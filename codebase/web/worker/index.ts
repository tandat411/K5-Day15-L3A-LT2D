// Background worker (pg-boss: a job queue stored in PostgreSQL — no Redis needed).
// Runs as its own process: `npm run worker` or the `worker` service in docker-compose.
// Handlers are placeholders until their milestone; they log and complete so queues stay healthy.
import { PgBoss } from "pg-boss";
import { env } from "@/lib/env";

export const QUEUES = {
  csvImport: "csv-import", // Milestone 4: parse + validate + import a CSV file
  calendarSync: "calendar-sync", // Milestone 5: pull Outlook / Google / Discord events
  notificationReminder: "notification-reminder", // Milestone 6: send FCM reminders
} as const;

async function main() {
  const boss = new PgBoss(env().DATABASE_URL);
  boss.on("error", (error) => console.error("[worker] pg-boss error", error));
  await boss.start();

  for (const name of Object.values(QUEUES)) {
    await boss.createQueue(name);
    await boss.work<Record<string, unknown>>(name, async (jobs) => {
      for (const job of jobs) {
        console.log(`[worker] ${name} job ${job.id}: handler is future work, marking done`, job.data);
      }
    });
  }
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
