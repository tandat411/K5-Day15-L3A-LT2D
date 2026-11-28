// Web push through Firebase Cloud Messaging (server side, firebase-admin).
// Data-only messages: our own service worker (public/sw.js) shows them, with a deep link.
import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { env } from "@/lib/env";

export type PushMessage = { title: string; body: string; url: string; tag?: string };

export function pushConfigured(): boolean {
  const raw = env().FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return false;
  try {
    const sa = JSON.parse(raw) as { project_id?: string; private_key?: string; client_email?: string };
    return !!(sa.project_id && sa.private_key && sa.client_email);
  } catch {
    return false;
  }
}

function messaging() {
  if (!getApps().length) {
    const sa = JSON.parse(env().FIREBASE_SERVICE_ACCOUNT_JSON!) as {
      project_id: string;
      private_key: string;
      client_email: string;
    };
    initializeApp({
      credential: cert({ projectId: sa.project_id, privateKey: sa.private_key, clientEmail: sa.client_email }),
    });
  }
  return getMessaging();
}

const DEAD_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

// Sends to every active device of the user; revokes tokens FCM reports as dead. Returns devices reached.
export async function sendToUser(userId: string, msg: PushMessage): Promise<number> {
  if (!pushConfigured()) return 0;
  const subs = await db
    .select({ id: schema.notificationSubscriptions.id, token: schema.notificationSubscriptions.fcmToken })
    .from(schema.notificationSubscriptions)
    .where(
      and(eq(schema.notificationSubscriptions.userId, userId), isNull(schema.notificationSubscriptions.revokedAt)),
    );
  if (subs.length === 0) return 0;

  const res = await messaging().sendEachForMulticast({
    tokens: subs.map((s) => s.token),
    data: { title: msg.title, body: msg.body, url: msg.url, tag: msg.tag ?? "" },
    webpush: { headers: { TTL: "3600", Urgency: "high" } },
  });
  const dead = res.responses.flatMap((r, i) =>
    !r.success && r.error && DEAD_TOKEN_CODES.has(r.error.code) ? [subs[i].id] : [],
  );
  if (dead.length) {
    await db
      .update(schema.notificationSubscriptions)
      .set({ revokedAt: new Date() })
      .where(inArray(schema.notificationSubscriptions.id, dead));
  }
  return res.successCount;
}
