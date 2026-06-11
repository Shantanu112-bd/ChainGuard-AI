import { NextRequest, NextResponse } from "next/server";
import { triggerAuditSchema } from "@/lib/validations";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { encrypt } from "@/lib/encryption";
import { enqueueAudit } from "@/lib/queue";
import { logEvent } from "@/lib/audit-log";

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate Session
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session || !session.user) {
      return NextResponse.json({ error: "unauthorized", message: "Please log in to trigger an audit" }, { status: 401 });
    }

    // 2. Parse and Validate Input
    const body = await req.json();
    const parsed = triggerAuditSchema.safeParse(body);
    
    if (!parsed.success) {
      return NextResponse.json({ 
        error: "validation_error", 
        message: (parsed.error as any).errors[0].message 
      }, { status: 400 });
    }

    const { contractCode, contractName, network } = parsed.data;

    // 3. Encrypt Contract Code for DB Storage
    const encryptedCode = encrypt(contractCode);
    const contractSizeBytes = Buffer.byteLength(contractCode, 'utf8');

    // 4. Create Audit Record
    const audit = await prisma.audit.create({
      data: {
        userId: session.user.id,
        contractName: contractName || "Untitled Contract",
        network: network || null,
        contractCode: encryptedCode,
        contractSizeBytes,
        status: "QUEUED"
      }
    });

    // 5. Log Event
    await logEvent({
      userId: session.user.id,
      auditId: audit.id,
      action: "audit.triggered",
      metadata: { contractSizeBytes },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    // 6. Enqueue BullMQ Job
    await enqueueAudit(audit.id, contractCode);

    return NextResponse.json({ auditId: audit.id, status: "QUEUED" }, { status: 201 });

  } catch (error: any) {
    console.error("Audit trigger error:", error);
    // Mask internal errors
    return NextResponse.json({ 
      error: "internal_error", 
      message: "An internal server error occurred" 
    }, { status: 500 });
  }
}
