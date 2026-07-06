import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { securityHeaders } from "@/middleware/security";

export async function GET(req: NextRequest) {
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
    const searchParams = req.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const skip = (page - 1) * limit;

    const [documents, total] = await Promise.all([
      prisma.document.findMany({
        where: {
          userId,
          deletedAt: null,
        },
        select: {
          id: true,
          originalName: true,
          fileSize: true,
          pageCount: true,
          processingStatus: true,
          createdAt: true,
          _count: {
            select: { chats: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.document.count({
        where: {
          userId,
          deletedAt: null,
        },
      }),
    ]);

    const response = new NextResponse(
      JSON.stringify({
        documents: documents.map((doc) => ({
          ...doc,
          chatCount: doc._count.chats,
          _count: undefined,
        })),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      }),
      { status: 200 }
    );

    return securityHeaders(response);
  } catch (error) {
    logger.error("Failed to list documents", error);
    const response = new NextResponse(
      JSON.stringify({ error: "Failed to fetch documents" }),
      { status: 500 }
    );
    return securityHeaders(response);
  }
}
