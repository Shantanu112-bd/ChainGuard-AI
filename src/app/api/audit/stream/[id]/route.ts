import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

export const dynamic = "force-dynamic";

const idSchema = z.string().cuid().or(z.string().uuid());

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || !session.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const resolvedParams = await params;
  const parsedId = idSchema.safeParse(resolvedParams.id);
  if (!parsedId.success) {
    return new Response("Invalid ID Format", { status: 400 });
  }

  const auditId = parsedId.data;

  // 1. Authorization check: Ensure user owns this audit
  const audit = await prisma.audit.findUnique({ where: { id: auditId } });
  if (!audit) {
    return new Response("Not Found", { status: 404 });
  }
  if (audit.userId !== session.user.id) {
    return new Response("Not Found", { status: 404 }); // Return 404 per security requirements
  }

  // 2. Setup Server-Sent Events stream
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      
      const sendEvent = (data: any) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch (e) {
          // Stream might be closed
        }
      };

      sendEvent({ status: "CONNECTED" });

      const Redis = (await import("ioredis")).default;
      const subscriber = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
      
      // Subscribe to updates for this specific audit
      await subscriber.subscribe(`audit-updates:${auditId}`);

      subscriber.on("message", async (channel, message) => {
        if (channel === `audit-updates:${auditId}`) {
          try {
            const data = JSON.parse(message);
            
            const currentAudit = await prisma.audit.findUnique({
              where: { id: auditId },
              include: { agentResults: true }
            });

            if (currentAudit) {
              const agentStatuses = currentAudit.agentResults.map(ar => ({
                type: ar.agentType,
                status: ar.status,
              }));

              sendEvent({
                event: data.event,
                auditStatus: currentAudit.status,
                score: currentAudit.score,
                agents: agentStatuses
              });

              if (currentAudit.status === "COMPLETED" || currentAudit.status === "FAILED") {
                subscriber.disconnect();
                controller.close();
              }
            }
          } catch (err) {
            console.error("Error parsing redis message", err);
          }
        }
      });

      // Catch-up sync: Send the current state immediately in case we missed events
      // during the brief window between creation and SSE connection.
      const catchupAudit = await prisma.audit.findUnique({
        where: { id: auditId },
        include: { agentResults: true }
      });
      if (catchupAudit) {
        const agentStatuses = catchupAudit.agentResults.map(ar => ({
          type: ar.agentType,
          status: ar.status,
        }));
        sendEvent({
          event: "catchup_sync",
          auditStatus: catchupAudit.status,
          score: catchupAudit.score,
          agents: agentStatuses
        });
        if (catchupAudit.status === "COMPLETED" || catchupAudit.status === "FAILED") {
          subscriber.disconnect();
          controller.close();
        }
      }

      // Handle client disconnect
      req.signal.addEventListener("abort", () => {
        subscriber.disconnect();
      });
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}
