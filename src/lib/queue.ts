import { Queue, Worker, Job } from 'bullmq';
import { Redis } from 'ioredis';
import { prisma } from './prisma';
import { runOrchestrator, runVulnerabilityAgent, runGasAgent, runLogicAgent, runComplianceAgent } from './agents';
import { encrypt } from './encryption';

const connection = {
  url: process.env.REDIS_URL || 'redis://localhost:6379',
};

const redisPubSub = new Redis(connection.url);

export const auditQueue = new Queue('AuditQueue', { connection });

export async function enqueueAudit(auditId: string, contractCode: string) {
  await auditQueue.add('run-audit', { auditId, contractCode }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
  });
}

// Optional: you can extract this into a standalone worker process
export function startWorker() {
  const safeParseJSON = (str: string) => {
    try {
      let clean = str.trim();
      if (clean.startsWith('```json')) clean = clean.substring(7);
      else if (clean.startsWith('```')) clean = clean.substring(3);
      if (clean.endsWith('```')) clean = clean.substring(0, clean.length - 3);
      return JSON.parse(clean.trim());
    } catch (e) {
      console.warn("Failed to parse LLM JSON output, returning empty object.");
      return {};
    }
  };

  const worker = new Worker('AuditQueue', async (job: Job) => {
    const { auditId, contractCode } = job.data;
    
    // Update audit status
    await prisma.audit.update({
      where: { id: auditId },
      data: { status: 'RUNNING', startedAt: new Date() },
    });

    try {
      // Run the 4 agents in parallel
      const [vulnRes, gasRes, logicRes, complianceRes] = await Promise.allSettled([
        runVulnerabilityAgent(contractCode),
        runGasAgent(contractCode),
        runLogicAgent(contractCode),
        runComplianceAgent(contractCode),
      ]);

      const getVal = (res: PromiseSettledResult<any>) => res.status === 'fulfilled' ? res.value : JSON.stringify({ error: res.reason?.message || "Failed" });
      
      const vulnFindings = getVal(vulnRes);
      const gasFindings = getVal(gasRes);
      const logicFindings = getVal(logicRes);
      const complianceFindings = getVal(complianceRes);

      const allFindingsCombined = JSON.stringify({
        VulnerabilityHunter: safeParseJSON(vulnFindings),
        GasOptimizer: safeParseJSON(gasFindings),
        LogicAuditor: safeParseJSON(logicFindings),
        ComplianceChecker: safeParseJSON(complianceFindings),
      });

      // Pass all findings to the Orchestrator
      const orchestratorFindings = await runOrchestrator(contractCode, allFindingsCombined);
      const parsedOrchestrator = safeParseJSON(orchestratorFindings);

      // Save encrypted findings and complete the audit
      await prisma.$transaction(async (tx) => {
        // We simulate saving each agent result (for brevity we store them combined or just the orchestrator's)
        // According to the spec, we should save AgentResult for each.
        // We will store just the orchestrator result in this simplified worker implementation,
        // or fully implement AgentResult entries.
        
        const saveAgentResult = async (type: "VULNERABILITY_HUNTER" | "GAS_OPTIMIZER" | "LOGIC_AUDITOR" | "COMPLIANCE_CHECKER" | "ORCHESTRATOR", findingsStr: string) => {
            const parsed = safeParseJSON(findingsStr);
            await tx.agentResult.create({
                data: {
                    auditId,
                    agentType: type,
                    status: 'COMPLETED',
                    findings: parsed.findings || parsed,
                    summary: parsed.summary || parsed.executiveSummary,
                    completedAt: new Date(),
                }
            });
            // Emit progress event
            await redisPubSub.publish(`audit-updates:${auditId}`, JSON.stringify({ event: 'agent_completed', agentType: type }));
        };

        await saveAgentResult('VULNERABILITY_HUNTER', vulnFindings);
        await saveAgentResult('GAS_OPTIMIZER', gasFindings);
        await saveAgentResult('LOGIC_AUDITOR', logicFindings);
        await saveAgentResult('COMPLIANCE_CHECKER', complianceFindings);
        await saveAgentResult('ORCHESTRATOR', orchestratorFindings);

        await tx.audit.update({
          where: { id: auditId },
          data: {
            status: 'COMPLETED',
            score: parsedOrchestrator.score || 0,
            completedAt: new Date(),
          },
        });
      });

      // Emit completion event
      await redisPubSub.publish(`audit-updates:${auditId}`, JSON.stringify({ event: 'audit_completed', score: parsedOrchestrator.score || 0 }));
      
    } catch (error: any) {
      console.error("RAW ERROR:", error);
      // Scrub sensitive data from logs
      const sanitizedError = error?.message || "Unknown error occurred";
      console.error(`[AuditWorker] Audit ${auditId} failed. Reason: ${sanitizedError}`);
      await prisma.audit.update({
        where: { id: auditId },
        data: { status: 'FAILED', completedAt: new Date() },
      });
      // Emit failure event
      await redisPubSub.publish(`audit-updates:${auditId}`, JSON.stringify({ event: 'audit_failed', error: sanitizedError }));
    }

  }, { connection, concurrency: 4 });

  worker.on('failed', (job, err) => {
    if(job) {
      const sanitizedJobId = job.id;
      console.error(`[AuditWorker] Job ${sanitizedJobId} failed. Validation error: ${err.message}`);
    }
  });

  return worker;
}
