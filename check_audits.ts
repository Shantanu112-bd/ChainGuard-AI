import { prisma } from './src/lib/prisma';

async function main() {
  const audits = await prisma.audit.findMany({
    select: { id: true, status: true, createdAt: true, _count: { select: { agentResults: true } } }
  });
  console.log(JSON.stringify(audits, null, 2));
}

main().finally(() => prisma.$disconnect());
