import { prisma } from './src/lib/prisma';
import fs from 'fs';

async function collectEvidence() {
  const evidence: any = {};
  
  // 1. Auth Evidence - Get user with a session
  const user = await prisma.user.findFirst({
    where: { sessions: { some: {} } },
    include: { accounts: true, sessions: true },
    orderBy: { createdAt: 'desc' }
  });
  evidence.auth = {
    userRecord: user ? { id: user.id, email: user.email, name: user.name } : null,
    accountRecord: user?.accounts[0] ? { providerId: user.accounts[0].providerId, accountId: user.accounts[0].accountId } : null,
    sessionRecord: user?.sessions[0] ? { tokenSnippet: user.sessions[0].token.substring(0, 10) + '...', expiresAt: user.sessions[0].expiresAt } : null
  };

  // 2. Audit DB Evidence - Get any completed audit
  const audit = await prisma.audit.findFirst({
    where: { status: 'COMPLETED' },
    include: { agentResults: true },
    orderBy: { createdAt: 'desc' }
  });

  if (audit) {
    evidence.audit = {
      id: audit.id,
      contractName: audit.contractName,
      status: audit.status,
      score: audit.score,
      createdAt: audit.createdAt,
      completedAt: audit.completedAt,
      durationMs: audit.completedAt ? audit.completedAt.getTime() - audit.createdAt.getTime() : null,
      agentResults: audit.agentResults.map(ar => ({
        type: ar.agentType,
        status: ar.status,
        findingsCount: (ar.findings as any[]).length,
        durationMs: ar.durationMs,
        tokensUsed: ar.tokensUsed
      }))
    };
    
    // Pick one agent to show raw output vs parsed
    const sampleAgent = audit.agentResults[0];
    if (sampleAgent) {
      evidence.gemini = {
        agentType: sampleAgent.agentType,
        rawOutputSnippet: sampleAgent.rawOutput?.substring(0, 500) + '...',
        parsedFindings: sampleAgent.findings
      };
    }
  }

  fs.writeFileSync('evidence.json', JSON.stringify(evidence, null, 2));
  console.log("Evidence collected!");
}

collectEvidence().catch(console.error).finally(() => prisma.$disconnect());
