import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

const RATE_LIMIT_WINDOW = parseInt(process.env.RATE_LIMIT_WINDOW || "15"); // minutes
const RATE_LIMIT_REQUESTS = parseInt(process.env.RATE_LIMIT_REQUESTS || "100");

export const createRateLimiter = (
  windowMs: number = RATE_LIMIT_WINDOW * 60 * 1000,
  maxRequests: number = RATE_LIMIT_REQUESTS
) => {
  return async (identifier: string): Promise<{ limited: boolean; remaining: number }> => {
    const now = new Date();
    const windowStart = new Date(now.getTime() - windowMs);

    const record = await prisma.rateLimitRecord.findFirst({
      where: {
        identifier,
        resetAt: {
          gt: windowStart,
        },
      },
    });

    if (!record) {
      await prisma.rateLimitRecord.create({
        data: {
          identifier,
          count: 1,
          resetAt: new Date(now.getTime() + windowMs),
        },
      });

      return { limited: false, remaining: maxRequests - 1 };
    }

    if (record.count >= maxRequests) {
      logger.warn("Rate limit exceeded", {
        identifier,
        count: record.count,
      });

      return { limited: true, remaining: 0 };
    }

    await prisma.rateLimitRecord.update({
      where: { id: record.id },
      data: { count: record.count + 1 },
    });

    return { limited: false, remaining: maxRequests - record.count - 1 };
  };
};

export const rateLimitMiddleware = async (
  req: NextRequest,
  identifier: string
): Promise<NextResponse | null> => {
  const limiter = createRateLimiter();
  const result = await limiter(identifier);

  if (result.limited) {
    logger.warn("Request rejected due to rate limit", { identifier });

    return new NextResponse(
      JSON.stringify({
        error: "Too many requests. Please try again later.",
        retryAfter: RATE_LIMIT_WINDOW,
      }),
      {
        status: 429,
        headers: {
          "Retry-After": RATE_LIMIT_WINDOW.toString(),
          "Content-Type": "application/json",
        },
      }
    );
  }

  return null;
};

export const getUserIdentifier = (req: NextRequest): string => {
  const token = req.headers.get("authorization")?.split(" ")[1];
  const apiKey = req.headers.get("x-api-key");
  const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";

  if (token) return `token:${token}`;
  if (apiKey) return `apikey:${apiKey}`;
  return `ip:${ip}`;
};
