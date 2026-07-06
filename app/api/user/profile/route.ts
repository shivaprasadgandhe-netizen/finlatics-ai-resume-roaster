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
      select: {
        id: true,
        email: true,
        name: true,
        bio: true,
        department: true,
        avatar: true,
        role: true,
        twoFactorEnabled: true,
        createdAt: true,
        lastLogin: true,
      },
    });

    if (!user) {
      const response = new NextResponse(
        JSON.stringify({ error: "User not found" }),
        { status: 404 }
      );
      return securityHeaders(response);
    }

    const response = new NextResponse(JSON.stringify({ user }), { status: 200 });
    return securityHeaders(response);
  } catch (error) {
    logger.error("Failed to fetch profile", error);
    const response = new NextResponse(
      JSON.stringify({ error: "Failed to fetch profile" }),
      { status: 500 }
    );
    return securityHeaders(response);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      const response = new NextResponse(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401 }
      );
      return securityHeaders(response);
    }

    const body = await req.json();
    const { name, bio, department } = body;

    const userId = (session.user as any).id;

    const updated = await prisma.user.update({
      where: { email: session.user.email },
      data: {
        ...(name && { name }),
        ...(bio && { bio }),
        ...(department && { department }),
      },
      select: {
        id: true,
        email: true,
        name: true,
        bio: true,
        department: true,
      },
    });

    await logger.logAudit(
      userId,
      "PROFILE_UPDATE",
      "user",
      userId,
      "success",
      req.headers.get("x-forwarded-for") || undefined,
      req.headers.get("user-agent") || undefined,
      { updatedFields: Object.keys(body) }
    );

    const response = new NextResponse(
      JSON.stringify({ message: "Profile updated", user: updated }),
      { status: 200 }
    );
    return securityHeaders(response);
  } catch (error) {
    logger.error("Failed to update profile", error);
    const response = new NextResponse(
      JSON.stringify({ error: "Failed to update profile" }),
      { status: 500 }
    );
    return securityHeaders(response);
  }
}
