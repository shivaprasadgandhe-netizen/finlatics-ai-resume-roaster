import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { securityHeaders } from "@/middleware/security";
import path from "path";
import fs from "fs";

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      const response = new NextResponse(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401 }
      );
      return securityHeaders(response);
    }

    const userId = (session.user as any).id;
    const documentId = params.id;

    const document = await prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document || document.userId !== userId) {
      const response = new NextResponse(
        JSON.stringify({ error: "Document not found" }),
        { status: 404 }
      );
      return securityHeaders(response);
    }

    const uploadDir = path.join(process.cwd(), "uploads");
    const filePath = path.join(uploadDir, document.storageKey);

    try {
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath);
      }
    } catch (fileError) {
      logger.warn("Failed to delete file from disk", { documentId });
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { deletedAt: new Date() },
    });

    await logger.logAudit(
      userId,
      "DOCUMENT_DELETE",
      "document",
      documentId,
      "success",
      req.headers.get("x-forwarded-for") || undefined,
      req.headers.get("user-agent") || undefined,
      { documentName: document.originalName }
    );

    const response = new NextResponse(
      JSON.stringify({ message: "Document deleted successfully" }),
      { status: 200 }
    );

    return securityHeaders(response);
  } catch (error) {
    logger.error("Failed to delete document", error);
    const response = new NextResponse(
      JSON.stringify({ error: "Failed to delete document" }),
      { status: 500 }
    );
    return securityHeaders(response);
  }
}
