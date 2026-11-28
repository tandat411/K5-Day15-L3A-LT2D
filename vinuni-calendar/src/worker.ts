import { db } from "@/lib/db";
import { runCsvImport } from "@/lib/csv-import-runner";
import type { SyncJob } from "@prisma/client";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let stopping = false;
process.on("SIGINT", () => { stopping = true; });
process.on("SIGTERM", () => { stopping = true; });

async function claimJob() {
  return db.$transaction(async (tx) => {
    const jobs = await tx.$queryRaw<SyncJob[]>`SELECT * FROM "SyncJob" WHERE "status" = 'queued' ORDER BY "createdAt" ASC FOR UPDATE SKIP LOCKED LIMIT 1`;
    const job = jobs[0];
    if (!job) return null;
    await tx.syncJob.update({ where: { id: job.id }, data: { status: "running", attempts: { increment: 1 }, startedAt: new Date() } });
    return job;
  });
}

async function main() {
  console.log("VinUni background worker is listening for queued jobs.");
  while (!stopping) {
    const job = await claimJob();
    if (!job) { await pause(1500); continue; }
    try {
      if (job.kind === "csv_import" && job.payload && typeof job.payload === "object" && "importId" in job.payload) {
        await runCsvImport(String(job.payload.importId));
        await db.syncJob.update({ where: { id: job.id }, data: { status: "completed", completedAt: new Date(), error: null } });
      } else {
        throw new Error(`Chưa cấu hình handler cho tác vụ ${job.kind}.`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Tác vụ thất bại.";
      await db.syncJob.update({ where: { id: job.id }, data: { status: "failed", completedAt: new Date(), error: message } });
      if (job.kind === "csv_import" && job.payload && typeof job.payload === "object" && "importId" in job.payload) {
        await db.csvImport.update({ where: { id: String(job.payload.importId) }, data: { status: "failed" } }).catch(() => undefined);
      }
      console.error(`Job ${job.id} failed: ${message}`);
    }
  }
  await db.$disconnect();
}

main().catch(async (error) => { console.error(error); await db.$disconnect(); process.exitCode = 1; });
