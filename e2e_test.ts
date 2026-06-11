import { prisma } from './src/lib/prisma';
import { enqueueAudit } from './src/lib/queue';

const VULNERABLE_CONTRACT = `
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract VulnerableBank {
    mapping(address => uint256) public balances;

    function deposit() public payable {
        balances[msg.sender] += msg.value;
    }

    function withdraw() public {
        uint256 balance = balances[msg.sender];
        require(balance > 0, "Insufficient balance");

        (bool success, ) = msg.sender.call{value: balance}("");
        require(success, "Transfer failed");

        balances[msg.sender] = 0;
    }
}
`;

async function main() {
  console.log("🚀 Starting Validation Phase 4 E2E Test...");

  // 1. Ensure user
  let user = await prisma.user.findFirst({ where: { email: "e2e@chainguard.com" } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        name: "E2E Tester",
        email: "e2e@chainguard.com",
        emailVerified: true
      }
    });
  }

  // 2. Create Audit
  const audit = await prisma.audit.create({
    data: {
      userId: user.id,
      contractName: "VulnerableBank",
      network: "manual",
      contractCode: VULNERABLE_CONTRACT,
      contractSizeBytes: VULNERABLE_CONTRACT.length,
      status: "QUEUED"
    }
  });

  console.log("✅ Created Audit:", audit.id);

  // 3. Enqueue
  await enqueueAudit(audit.id, VULNERABLE_CONTRACT);
  console.log("✅ Enqueued job in BullMQ");

  // 4. Poll database until complete or failed
  console.log("⏳ Waiting for agents to complete (this tests parallel agents, orchestration, Gemini output parsing, and Redis)...");
  
  let attempts = 0;
  while(attempts < 30) {
    await new Promise(r => setTimeout(r, 2000));
    const current = await prisma.audit.findUnique({
      where: { id: audit.id },
      include: { agentResults: true }
    });

    if (current && (current.status === "COMPLETED" || current.status === "FAILED")) {
      console.log(`\n🎉 Audit finished with status: ${current.status}`);
      console.log(`Score: ${current.score}`);
      console.log(`Agent Results: ${current.agentResults.length} agents finished`);
      current.agentResults.forEach(ar => {
         console.log(`- ${ar.agentType}: ${ar.status}`);
      });
      break;
    }
    process.stdout.write(".");
    attempts++;
  }
}

main().catch(console.error).finally(() => {
  prisma.$disconnect();
  process.exit(0);
});
