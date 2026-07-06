import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ragService } from "@/lib/claude-rag";
import { logger } from "@/lib/logger";
import { rateLimitMiddleware, getUserIdentifier } from "@/middleware/rateLimiter";
import { securityHeaders } from "@/middleware/security";
import { z } from "zod";

const querySchema = z.object({
  documentId: z.string(),
  query: z.string().min(1).max(1000),
  chatId: z.string().optional(),
});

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

    const body = await req.json();
    const parsed = querySchema.safeParse(body);

    if (!parsed.success) {
      const response = new NextResponse(
        JSON.stringify({ error: "Invalid input" }),
        { status: 400 }
      );
      return securityHeaders(response);
    }

    const { documentId, query, chatId } = parsed.data;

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

    if (document.processingStatus !== "completed") {
      const response = new NextResponse(
        JSON.stringify({ error: "Document is still being processed" }),
        { status: 400 }
      );
      return securityHeaders(response);
    }

    let chat = null;

    if (chatId) {
      chat = await prisma.chat.findUnique({
        where: { id: chatId },
      });

      if (!chat || chat.userId !== userId) {
        const response = new NextResponse(
          JSON.stringify({ error: "Chat not found" }),
          { status: 404 }
        );
        return securityHeaders(response);
      }
    } else {
      chat = await prisma.chat.create({
        data: {
          userId,
          documentId,
          title: query.substring(0, 100),
        },
      });
    }

    const { answer, citations, tokensUsed } = await ragService.analyzeResume(
      documentId,
      query
    );

    const message = await prisma.message.create({
      data: {
        chatId: chat.id,
        role: "assistant",
        content: answer,
        sourceCitations: citations.map((c) => ({
          id: c.id,
          content: c.content,
          page: c.page,
        })),
        tokens: tokensUsed,
        model: process.env.CLAUDE_MODEL || "claude-sonnet-5",
      },
    });

    await logger.logAudit(
      userId,
      "DOCUMENT_QUERY",
      "document",
      documentId,
      "success",
      req.headers.get("x-forwarded-for") || undefined,
      req.headers.get("user-agent") || undefined,
      { query: query.substring(0, 100), citations: citations.length }
    );

    const response = new NextResponse(
      JSON.stringify({
        chatId: chat.id,
        messageId: message.id,
        answer,
        citations,
        tokensUsed,
      }),
      { status: 200 }
    );

    return securityHeaders(response);
  } catch (error) {
    logger.error("Query failed", error);
    const response = new NextResponse(
      JSON.stringify({ error: "Query processing failed" }),
      { status: 500 }
    );
    return securityHeaders(response);
  }
}
