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

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (user?.role !== "admin") {
      const response = new NextResponse(
        JSON.stringify({ error: "Forbidden: Admin access required" }),
        { status: 403 }
      );
      return securityHeaders(response);
    }

    const searchParams = req.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const userId = searchParams.get("userId");
    const action = searchParams.get("action");
    const skip = (page - 1) * limit;

    const where: any = {};
    if (userId) where.userId = userId;
    if (action) where.action = action;

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        select: {
          id: true,
          userId: true,
          user: { select: { name: true, email: true } },
          action: true,
          resource: true,
          resourceId: true,
          status: true,
          ipAddress: true,
          details: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    const response = new NextResponse(
      JSON.stringify({
        logs,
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
    logger.error("Failed to fetch audit logs", error);
    const response = new NextResponse(
      JSON.stringify({ error: "Failed to fetch audit logs" }),
      { status: 500 }
    );
    return securityHeaders(response);
  }
}
