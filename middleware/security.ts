import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

export const securityHeaders = (response: NextResponse) => {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=()");
  response.headers.set("Content-Security-Policy", "default-src 'self'");
  response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  return response;
};

export const validateApiKey = async (req: NextRequest) => {
  const apiKey = req.headers.get("x-api-key");

  if (!apiKey) {
    return { valid: false, error: "API key required" };
  }

  const hash = require("crypto")
    .createHash("sha256")
    .update(apiKey)
    .digest("hex");

  const keyRecord = await prisma.apiKey.findUnique({
    where: { hashedKey: hash },
    include: { user: true },
  });

  if (!keyRecord || !keyRecord.active) {
    logger.warn("Invalid API key attempt", {
      apiKey: apiKey.substring(0, 10),
    });
    return { valid: false, error: "Invalid API key" };
  }

  if (keyRecord.expiresAt && keyRecord.expiresAt < new Date()) {
    return { valid: false, error: "API key expired" };
  }

  await prisma.apiKey.update({
    where: { id: keyRecord.id },
    data: { lastUsed: new Date() },
  });

  return { valid: true, user: keyRecord.user };
};

export const validateJWT = async (req: NextRequest) => {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });

  if (!token) {
    return { valid: false, error: "Unauthorized" };
  }

  return { valid: true, user: token };
};

export const validateRequestBody = (
  body: any,
  schema: any
): { valid: boolean; error?: string; data?: any } => {
  try {
    const data = schema.parse(body);
    return { valid: true, data };
  } catch (error: any) {
    const errorMsg = error.errors?.[0]?.message || "Invalid request body";
    return { valid: false, error: errorMsg };
  }
};

export const logSecurityEvent = async (
  userId: string,
  event: string,
  details: any,
  ipAddress?: string
) => {
  await logger.logAudit(
    userId,
    "SECURITY_EVENT",
    "security",
    event,
    "warning",
    ipAddress,
    undefined,
    details
  );
};

export const detectSuspiciousActivity = async (
  userId: string,
  ipAddress: string
): Promise<boolean> => {
  const recentLogs = await prisma.auditLog.findMany({
    where: {
      userId,
      createdAt: {
        gte: new Date(Date.now() - 5 * 60 * 1000),
      },
    },
  });

  if (recentLogs.length > 20) {
    logger.warn("Suspicious activity detected", { userId, ipAddress });
    return true;
  }

  return false;
};
