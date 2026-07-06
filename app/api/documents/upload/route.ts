import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pdfProcessor } from "@/lib/pdf";
import { embeddingsService } from "@/lib/embeddings";
import { encryption } from "@/lib/encryption";
import { logger } from "@/lib/logger";
import { rateLimitMiddleware, getUserIdentifier } from "@/middleware/rateLimiter";
import { securityHeaders } from "@/middleware/security";
import path from "path";
import fs from "fs";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      const response = new NextResponse(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401 }
      );
      return securityHeaders(response);
    }

    const userId = session.user.id as string;
    const identifier = getUserIdentifier(req);

    const rateLimitResult = await rateLimitMiddleware(req, identifier);
    if (rateLimitResult) {
      return rateLimitResult;
    }

    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      const response = new NextResponse(
        JSON.stringify({ error: "No file provided" }),
        { status: 400 }
      );
      return securityHeaders(response);
    }

    if (!pdfProcessor.validateMimeType(file.type)) {
      const response = new NextResponse(
        JSON.stringify({ error: "Only PDF files are allowed" }),
        { status: 400 }
      );
      return securityHeaders(response);
    }

    if (!pdfProcessor.validateFileSize(file.size)) {
      const response = new NextResponse(
        JSON.stringify({ error: "File size exceeds maximum limit (50MB)" }),
        { status: 400 }
      );
      return securityHeaders(response);
    }

    const buffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(buffer);

    if (!pdfProcessor.validatePDF(Buffer.from(uint8Array))) {
      const response = new NextResponse(
        JSON.stringify({ error: "Invalid PDF file" }),
        { status: 400 }
      );
      return securityHeaders(response);
    }

    const fileHash = pdfProcessor.calculateHash(Buffer.from(uint8Array));

    const existingDoc = await prisma.document.findUnique({
      where: { hash: fileHash },
    });

    if (existingDoc) {
      const response = new NextResponse(
        JSON.stringify({ error: "This file has already been uploaded" }),
        { status: 400 }
      );
      return securityHeaders(response);
    }

    const pdfBuffer = Buffer.from(uint8Array);
    const pageCount = await pdfProcessor.getPageCount(pdfBuffer);
    const extractedText = await pdfProcessor.extractText(pdfBuffer);

    const storageKey = `${userId}/${encryption.generateSecureToken(16)}-${file.name}`;
    const uploadPath = path.join(UPLOAD_DIR, storageKey);

    await fs.promises.mkdir(path.dirname(uploadPath), { recursive: true });

    const encryptedData = encryption.encryptData(
      Buffer.from(uint8Array).toString("base64")
    );
    await fs.promises.writeFile(uploadPath, encryptedData);

    const document = await prisma.document.create({
      data: {
        userId,
        originalName: file.name,
        storageKey,
        fileSize: file.size,
        pageCount,
        mimeType: file.type,
        hash: fileHash,
        extractedText,
        processingStatus: "processing",
        encrypted: true,
      },
    });

    const chunks = pdfProcessor.chunkText(extractedText);

    try {
      await embeddingsService.processDocumentChunks(document.id, chunks);

      await prisma.document.update({
        where: { id: document.id },
        data: { processingStatus: "completed" },
      });

      logger.info("Document processed successfully", {
        documentId: document.id,
        pageCount,
        chunks: chunks.length,
      });
    } catch (processingError) {
      await prisma.document.update({
        where: { id: document.id },
        data: {
          processingStatus: "failed",
          errorMessage: "Failed to process embeddings",
        },
      });

      logger.error("Document processing failed", processingError);
    }

    await logger.logAudit(
      userId,
      "DOCUMENT_UPLOAD",
      "document",
      document.id,
      "success",
      req.headers.get("x-forwarded-for") || undefined,
      req.headers.get("user-agent") || undefined,
      { fileName: file.name, size: file.size }
    );

    const response = new NextResponse(
      JSON.stringify({
        message: "Document uploaded successfully",
        document: {
          id: document.id,
          name: document.originalName,
          pageCount,
          chunkCount: chunks.length,
          processingStatus: document.processingStatus,
        },
      }),
      { status: 201 }
    );

    return securityHeaders(response);
  } catch (error) {
    logger.error("Upload failed", error);
    const response = new NextResponse(
      JSON.stringify({ error: "Upload failed" }),
      { status: 500 }
    );
    return securityHeaders(response);
  }
}
