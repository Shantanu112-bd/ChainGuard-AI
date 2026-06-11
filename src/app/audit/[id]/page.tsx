import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AuditClient } from "./client";

export default async function AuditPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session) {
    redirect("/login");
  }

  const audit = await prisma.audit.findUnique({
    where: { id: resolvedParams.id },
    include: {
      agentResults: true
    }
  });

  if (!audit) {
    return (
      <div className="flex h-screen items-center justify-center">
        <h1 className="text-2xl font-bold">Audit not found</h1>
      </div>
    );
  }

  if (audit.userId !== session.user.id) {
    return (
      <div className="flex h-screen items-center justify-center">
        <h1 className="text-2xl font-bold">Unauthorized</h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="flex h-16 items-center px-6 border-b border-border/50 bg-background/95">
        <div className="flex items-center space-x-2 font-bold text-xl text-primary">
          <span className="text-emerald-500">🛡️</span>
          <span>ChainGuard AI</span>
        </div>
        <div className="ml-auto flex items-center space-x-4">
          <span className="text-sm text-muted-foreground">{session.user.email}</span>
        </div>
      </header>
      
      <main className="flex-1 p-6 max-w-6xl mx-auto w-full">
        <AuditClient initialAudit={audit as any} />
      </main>
    </div>
  );
}
