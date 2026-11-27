// Job queue (pg-boss: tables inside PostgreSQL, no Redis). The web app only SENDS jobs;
// worker/index.ts processes them.
import "server-only";
import { PgBoss } from "pg-boss";
import { env } from "@/lib/env";

export const QUEUES = {
  csvImport: "csv-import",
  calendarSync: "calendar-sync",
  notificationReminder: "notification-reminder",
} as const;

const globalForBoss = globalThis as unknown as { boss?: Promise<PgBoss> };

function boss(): Promise<PgBoss> {
  globalForBoss.boss ??= (async () => {
    const b = new PgBoss(env().DATABASE_URL);
    b.on("error", (error) => console.error("[queue] pg-boss error", error));
    await b.start();
    for (const name of Object.values(QUEUES)) await b.createQueue(name);
    return b;
  })();
  return globalForBoss.boss;
}

export async function enqueue(queue: (typeof QUEUES)[keyof typeof QUEUES], data: Record<string, unknown>) {
  const b = await boss();
  return b.send(queue, data, { retryLimit: 3, retryBackoff: true });
}
