import { prisma } from "@/lib/prisma";
import winston from "winston";

const winstonLogger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: "logs/error.log", level: "error" }),
    new winston.transports.File({ filename: "logs/combined.log" }),
  ],
});

if (process.env.NODE_ENV !== "production") {
  winstonLogger.add(
    new winston.transports.Console({
      format: winston.format.simple(),
    })
  );
}

export const logger = {
  info: (message: string, meta?: any) => {
    winstonLogger.info(message, meta);
  },

  warn: (message: string, meta?: any) => {
    winstonLogger.warn(message, meta);
  },

  error: (message: string, error?: Error | any) => {
    winstonLogger.error(message, {
      error: error?.message || error,
      stack: error?.stack,
    });
  },

  debug: (message: string, meta?: any) => {
    winstonLogger.debug(message, meta);
  },

  logAudit: async (
    userId: string,
    action: string,
    resource: string,
    resourceId: string,
    status: string,
    ipAddress?: string,
    userAgent?: string,
    details?: any,
    changesBefore?: any,
    changesAfter?: any
  ) => {
    try {
      await prisma.auditLog.create({
        data: {
          userId,
          action,
          resource,
          resourceId,
          status,
          ipAddress: ipAddress || "unknown",
          userAgent: userAgent || undefined,
          details,
          changesBefore,
          changesAfter,
        },
      });

      winstonLogger.info(`Audit: ${action} on ${resource}`, {
        userId,
        resourceId,
        status,
      });
    } catch (err) {
      winstonLogger.error("Failed to log audit", { error: err });
    }
  },

  logSystemEvent: async (
    level: string,
    message: string,
    context?: any
  ) => {
    try {
      await prisma.systemLog.create({
        data: {
          level,
          message,
          context,
        },
      });
    } catch (err) {
      winstonLogger.error("Failed to log system event", { error: err });
    }
  },
};
