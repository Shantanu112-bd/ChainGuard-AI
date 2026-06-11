import { prisma } from "./prisma";

interface AuditLogOptions {
  userId?: string;
  auditId?: string;
  action: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Appends a new event to the AuditLog.
 * Append-only table; no updates or deletes permitted.
 */
export async function logEvent(options: AuditLogOptions) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: options.userId,
        auditId: options.auditId,
        action: options.action,
        metadata: options.metadata || {},
        ipAddress: options.ipAddress,
        userAgent: options.userAgent,
      },
    });
  } catch (error) {
    // We catch errors so that failing to log doesn't necessarily crash the critical path
    // In a real production system, this should be sent to a fallback logging mechanism (e.g., Sentry)
    console.error("Failed to insert AuditLog:", error);
  }
}
