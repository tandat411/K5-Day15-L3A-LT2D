// Background worker (pg-boss: a job queue stored in PostgreSQL — no Redis needed).
// Runs as its own process: `npm run worker` or the `worker` service in docker-compose.
// Started with `--conditions=react-server` so it can share the server modules in src/lib.
import { PgBoss } from "pg-boss";
import { runImport } from "@/lib/csv-import-run";
import { env } from "@/lib/env";
import { runSync, syncAllActive } from "@/lib/integrations/sync";
import { REMINDER_INTERVAL_MINUTES, runReminders } from "@/lib/notifications";
import { QUEUES } from "@/lib/queue";

async function main() {
  const boss = new PgBoss(env().DATABASE_URL);
  boss.on("error", (error) => console.error("[worker] pg-boss error", error));
  await boss.start();
  for (const name of Object.values(QUEUES)) await boss.createQueue(name);

  // Large CSV files (small ones are imported directly by the web app).
  await boss.work<{ importId: string; actorUserId?: string }>(QUEUES.csvImport, async (jobs) => {
    for (const job of jobs) {
      console.log(`[worker] csv-import ${job.data.importId}`);
      await runImport(job.data.importId, job.data.actorUserId ?? null); // throws → pg-boss retries (retryLimit 3)
    }
  });

  // Calendar sync: every 30 minutes for all active connections, or one account on demand.
  await boss.work<{ accountId?: string }>(QUEUES.calendarSync, async (jobs) => {
    for (const job of jobs) {
      if (job.data?.accountId) await runSync(job.data.accountId, "manual");
      else console.log("[worker] calendar-sync", JSON.stringify(await syncAllActive()));
    }
  });
  await boss.schedule(QUEUES.calendarSync, "*/30 * * * *", {}, { tz: "Asia/Ho_Chi_Minh" });

  // Reminders: every REMINDER_INTERVAL_MINUTES minutes.
  await boss.work(QUEUES.notificationReminder, async () => {
    const r = await runReminders(new Date());
    if (r.planned) console.log(`[worker] reminders planned ${r.planned}, delivered ${r.sent}`);
  });
  await boss.schedule(
    QUEUES.notificationReminder,
    `*/${REMINDER_INTERVAL_MINUTES} * * * *`,
    {},
    { tz: "Asia/Ho_Chi_Minh" },
  );

  console.log("[worker] ready, queues:", Object.values(QUEUES).join(", "));
  const shutdown = async () => {
    console.log("[worker] stopping…");
    await boss.stop();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((error) => {
  console.error("[worker] failed to start", error);
  process.exit(1);
});
