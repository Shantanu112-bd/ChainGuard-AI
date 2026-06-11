import { startWorker } from "./src/lib/queue";

console.log("Starting ChainGuard AI Background Worker...");
startWorker();
console.log("Worker is running and listening for jobs on AuditQueue.");
