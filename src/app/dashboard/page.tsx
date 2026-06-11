import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardClient } from "./client";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session) {
    redirect("/login");
  }

  // Fetch recent audits to show history
  const recentAudits = await prisma.audit.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      contractName: true,
      status: true,
      score: true,
      createdAt: true,
    }
  });

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <header className="flex h-16 items-center px-6 border-b border-border/50 bg-background/95">
        <div className="flex items-center space-x-2 font-bold text-xl text-primary">
          <span className="text-emerald-500">🛡️</span>
          <span>ChainGuard AI</span>
        </div>
        <div className="ml-auto flex items-center space-x-4">
          <span className="text-sm text-muted-foreground">{session.user.email}</span>
        </div>
      </header>
      
      <main className="flex-1 p-6 flex flex-col gap-6 md:flex-row">
        {/* Left column: Create New Audit */}
        <section className="flex-1 space-y-4 flex flex-col">
          <h2 className="text-2xl font-semibold">New Security Audit</h2>
          <DashboardClient />
        </section>

        {/* Right column: Recent Audits */}
        <aside className="w-full md:w-80 space-y-4">
          <h3 className="text-lg font-medium border-b border-border/50 pb-2">Recent Audits</h3>
          <div className="space-y-3">
            {recentAudits.length === 0 ? (
              <p className="text-sm text-muted-foreground">No audits yet. Run your first scan!</p>
            ) : (
              recentAudits.map((audit) => (
                <a href={`/audit/${audit.id}`} key={audit.id} className="block p-4 rounded-lg border border-border/50 bg-card hover:bg-muted/50 transition-colors">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium truncate">{audit.contractName}</span>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      audit.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-500' :
                      audit.status === 'FAILED' ? 'bg-destructive/10 text-destructive' :
                      'bg-blue-500/10 text-blue-500'
                    }`}>
                      {audit.status}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{audit.createdAt.toLocaleDateString()}</span>
                    {audit.status === 'COMPLETED' && <span>Score: {audit.score}/100</span>}
                  </div>
                </a>
              ))
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
