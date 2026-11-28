// Push outbox: every automatic push is queued here first (quiet hours, dedupe, digest), then the
// worker sends what is due. In-app (bell, dashboard) does not depend on this — it reads the data directly.
import "server-only";
import { and, inArray, isNull, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { digest, sendAfter } from "@/lib/notify-rules";
import { sendToUser } from "@/lib/push";

export type OutboxItem = { userId: string; title: string; body: string; url: string; dedupeKey: string };

export async function enqueuePush(items: OutboxItem[], now = new Date()) {
  if (!items.length) return 0;
  const after = sendAfter(now);
  const rows = await db
    .insert(schema.notificationOutbox)
    .values(items.map((i) => ({ ...i, title: i.title.slice(0, 120), body: i.body.slice(0, 400), sendAfter: after })))
    .onConflictDoNothing({ target: schema.notificationOutbox.dedupeKey })
    .returning({ id: schema.notificationOutbox.id });
  return rows.length;
}

// Worker: send what is due, one push (or one digest) per person.
export async function flushOutbox(now = new Date()) {
  const o = schema.notificationOutbox;
  const due = await db
    .select()
    .from(o)
    .where(and(isNull(o.sentAt), lte(o.sendAfter, now)))
    .orderBy(o.sendAfter)
    .limit(1000);
  const byUser = new Map<string, typeof due>();
  for (const m of due) byUser.set(m.userId, [...(byUser.get(m.userId) ?? []), m]);
  let devices = 0;
  for (const [userId, msgs] of byUser) {
    const msg = digest(msgs.map((m) => ({ title: m.title, body: m.body, url: m.url })));
    devices += await sendToUser(userId, {
      ...msg,
      tag: msgs.length > 1 ? "digest" : msgs[0].dedupeKey.slice(0, 60),
    }).catch(() => 0);
  }
  if (due.length)
    await db
      .update(o)
      .set({ sentAt: now })
      .where(
        inArray(
          o.id,
          due.map((m) => m.id),
        ),
      );
  return { messages: due.length, people: byUser.size, devices };
}
