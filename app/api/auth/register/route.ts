import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { encryption } from "@/lib/encryption";
import { logger } from "@/lib/logger";
import { securityHeaders } from "@/middleware/security";
import { z } from "zod";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  department: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = registerSchema.safeParse(body);

    if (!result.success) {
      const response = new NextResponse(
        JSON.stringify({ error: "Invalid input" }),
        { status: 400 }
      );
      return securityHeaders(response);
    }

    const { email, password, name, department } = result.data;

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      const response = new NextResponse(
        JSON.stringify({ error: "User already exists" }),
        { status: 400 }
      );
      return securityHeaders(response);
    }

    const hashedPassword = await encryption.hashPassword(password);
    const encryptionKey = encryption.generateSecureToken(32);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        department,
        emailVerified: new Date(),
        encryptionKey,
      },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    });

    await logger.logAudit(
      user.id,
      "USER_REGISTERED",
      "user",
      user.id,
      "success",
      req.headers.get("x-forwarded-for") || undefined
    );

    const response = new NextResponse(
      JSON.stringify({
        message: "Registration successful",
        user,
      }),
      { status: 201 }
    );

    return securityHeaders(response);
  } catch (error) {
    logger.error("Registration failed", error);
    const isProd = process.env.NODE_ENV === "production";
    const response = new NextResponse(
      JSON.stringify({
        error: "Registration failed",
        // Only exposed outside production — never leak internals to real users.
        ...(!isProd && {
          detail: error instanceof Error ? error.message : String(error),
        }),
      }),
      { status: 500 }
    );
    return securityHeaders(response);
  }
}
