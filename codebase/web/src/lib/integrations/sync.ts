// Calendar sync. All provider calls happen here on the server (or in the worker); tokens are
// decrypted only in memory and never sent to the browser.
// Conflict rule: our database is the source of truth for events created in the app. Events that
// come from Outlook / Google / Discord are read-only mirrors: edit them at the source.
import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { decryptToken, encryptToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import {
  EVENT_SOURCE,
  fetchWithRetry,
  mapDiscordEvent,
  mapGoogleEvent,
  mapGraphEvent,
  needsRefresh,
  planSync,
  ProviderError,
  TOKEN_URL,
  type ExternalEvent,
  type Provider,
} from "@/lib/integrations/providers";

const WINDOW_PAST_DAYS = 7;
const WINDOW_FUTURE_DAYS = 60;

type Account = typeof schema.integrationAccounts.$inferSelect;

export class TokenExpiredError extends Error {}

export function redirectUri(provider: "microsoft" | "google"): string {
  return `${env().BETTER_AUTH_URL}/api/integrations/${provider}/callback`;
}

export function providerConfigured(provider: Provider): boolean {
  const e = env();
  if (provider === "microsoft")
    return !!(e.MICROSOFT_CLIENT_ID && e.MICROSOFT_CLIENT_SECRET && e.INTEGRATION_TOKEN_KEY);
  if (provider === "google") return !!(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET && e.INTEGRATION_TOKEN_KEY);
  return !!(e.DISCORD_BOT_TOKEN && e.DISCORD_GUILD_ID);
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };

async function tokenRequest(provider: "microsoft" | "google", params: Record<string, string>): Promise<TokenResponse> {
  const e = env();
  const body = new URLSearchParams({
    client_id: provider === "microsoft" ? e.MICROSOFT_CLIENT_ID! : e.GOOGLE_CLIENT_ID!,
    client_secret: provider === "microsoft" ? e.MICROSOFT_CLIENT_SECRET! : e.GOOGLE_CLIENT_SECRET!,
    ...params,
  });
  const url = provider === "microsoft" ? TOKEN_URL.microsoft(e.MICROSOFT_TENANT_ID) : TOKEN_URL.google();
  const res = await fetchWithRetry(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await res.json().catch(() => ({}))) as Partial<TokenResponse> & { error?: string };
  if (!res.ok || !json.access_token) {
    const message = json.error ?? `HTTP ${res.status}`;
    if (res.status === 400 || res.status === 401) throw new TokenExpiredError(`Token không còn hợp lệ (${message})`);
    throw new ProviderError(message, res.status);
  }
  return json as TokenResponse;
}

// OAuth callback: exchange the code, find which account it is, store tokens encrypted.
export async function connectOAuthAccount(provider: "microsoft" | "google", code: string, userId: string) {
  const tokens = await tokenRequest(provider, {
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(provider),
  });
  const meUrl =
    provider === "microsoft"
      ? "https://graph.microsoft.com/v1.0/me"
      : "https://openidconnect.googleapis.com/v1/userinfo";
  const me = await fetchWithRetry(meUrl, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
  if (!me.ok) throw new ProviderError("Không đọc được thông tin tài khoản", me.status);
  const profile = (await me.json()) as { id?: string; sub?: string };
  const providerAccountId = profile.id ?? profile.sub;
  if (!providerAccountId) throw new Error("Thiếu id tài khoản");

  const key = env().INTEGRATION_TOKEN_KEY;
  const values = {
    userId,
    provider,
    providerAccountId,
    accessTokenEnc: encryptToken(tokens.access_token, key),
    refreshTokenEnc: tokens.refresh_token ? encryptToken(tokens.refresh_token, key) : null,
    expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
    scopes: tokens.scope ?? null,
    status: "active" as const,
  };
  const [row] = await db
    .insert(schema.integrationAccounts)
    .values(values)
    .onConflictDoUpdate({
      target: [schema.integrationAccounts.provider, schema.integrationAccounts.providerAccountId],
      // keep the old refresh token if the provider did not send a new one
      set: { ...values, refreshTokenEnc: values.refreshTokenEnc ?? undefined },
    })
    .returning();
  await writeAudit({
    actorUserId: userId,
    action: "integration.connect",
    entityType: "integration",
    entityId: row.id,
    metadata: { provider },
  });
  return row;
}

export async function connectDiscord(userId: string) {
  const e = env();
  const res = await fetchWithRetry(`https://discord.com/api/v10/guilds/${e.DISCORD_GUILD_ID}`, {
    headers: { Authorization: `Bot ${e.DISCORD_BOT_TOKEN}` },
  });
  if (!res.ok) throw new ProviderError("Bot không đọc được server Discord (kiểm token / quyền bot)", res.status);
  const [row] = await db
    .insert(schema.integrationAccounts)
    .values({
      userId,
      provider: "discord",
      providerAccountId: e.DISCORD_GUILD_ID!,
      status: "active",
      defaultEventType: "workshop",
    })
    .onConflictDoUpdate({
      target: [schema.integrationAccounts.provider, schema.integrationAccounts.providerAccountId],
      set: { status: "active", userId },
    })
    .returning();
  await writeAudit({
    actorUserId: userId,
    action: "integration.connect",
    entityType: "integration",
    entityId: row.id,
    metadata: { provider: "discord" },
  });
  return row;
}

async function accessToken(account: Account): Promise<string> {
  const key = env().INTEGRATION_TOKEN_KEY;
  if (!account.accessTokenEnc) throw new TokenExpiredError("Chưa có token, hãy kết nối lại");
  if (!needsRefresh(account.expiresAt, new Date())) return decryptToken(account.accessTokenEnc, key);
  if (!account.refreshTokenEnc) throw new TokenExpiredError("Token hết hạn và không có refresh token, hãy kết nối lại");

  const tokens = await tokenRequest(account.provider as "microsoft" | "google", {
    grant_type: "refresh_token",
    refresh_token: decryptToken(account.refreshTokenEnc, key),
  });
  await db
    .update(schema.integrationAccounts)
    .set({
      accessTokenEnc: encryptToken(tokens.access_token, key),
      ...(tokens.refresh_token ? { refreshTokenEnc: encryptToken(tokens.refresh_token, key) } : {}),
      expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
      status: "active",
    })
    .where(eq(schema.integrationAccounts.id, account.id));
  return tokens.access_token;
}

async function fetchJson(url: string, headers: Record<string, string>) {
  const res = await fetchWithRetry(url, { headers });
  if (res.status === 401) throw new TokenExpiredError("Nhà cung cấp từ chối token (401)");
  if (!res.ok) throw new ProviderError(`HTTP ${res.status} khi đọc lịch`, res.status);
  return res.json();
}

async function fetchExternalEvents(account: Account): Promise<ExternalEvent[]> {
  const from = new Date(Date.now() - WINDOW_PAST_DAYS * 86_400_000).toISOString();
  const to = new Date(Date.now() + WINDOW_FUTURE_DAYS * 86_400_000).toISOString();
  const out: ExternalEvent[] = [];
  const keep = (e: ExternalEvent | null) => e && out.push(e);

  if (account.provider === "microsoft") {
    const headers = { Authorization: `Bearer ${await accessToken(account)}`, Prefer: 'outlook.timezone="UTC"' };
    let url: string | undefined =
      `https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=${from}&endDateTime=${to}&$top=100` +
      `&$select=id,subject,bodyPreview,start,end,isAllDay,isCancelled,onlineMeeting`;
    for (let page = 0; url && page < 50; page++) {
      const data = (await fetchJson(url, headers)) as {
        value: Parameters<typeof mapGraphEvent>[0][];
        "@odata.nextLink"?: string;
      };
      data.value.forEach((e) => keep(mapGraphEvent(e)));
      url = data["@odata.nextLink"];
    }
  } else if (account.provider === "google") {
    const headers = { Authorization: `Bearer ${await accessToken(account)}` };
    let pageToken: string | undefined;
    for (let page = 0; page < 50; page++) {
      const q = new URLSearchParams({
        timeMin: from,
        timeMax: to,
        singleEvents: "true",
        showDeleted: "true",
        maxResults: "250",
      });
      if (pageToken) q.set("pageToken", pageToken);
      const data = (await fetchJson(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?${q}`,
        headers,
      )) as {
        items?: Parameters<typeof mapGoogleEvent>[0][];
        nextPageToken?: string;
      };
      (data.items ?? []).forEach((e) => keep(mapGoogleEvent(e)));
      pageToken = data.nextPageToken;
      if (!pageToken) break;
    }
  } else {
    const e = env();
    const data = (await fetchJson(`https://discord.com/api/v10/guilds/${account.providerAccountId}/scheduled-events`, {
      Authorization: `Bot ${e.DISCORD_BOT_TOKEN}`,
    })) as Parameters<typeof mapDiscordEvent>[0][];
    data.forEach((ev) => keep(mapDiscordEvent(ev)));
  }
  return out;
}

// One sync run, logged in sync_jobs. Safe to re-run: unchanged events are skipped.
export async function runSync(accountId: string, trigger: "schedule" | "manual", actorUserId: string | null = null) {
  const [account] = await db
    .select()
    .from(schema.integrationAccounts)
    .where(eq(schema.integrationAccounts.id, accountId));
  if (!account) throw new Error("Không tìm thấy kết nối");
  const [job] = await db
    .insert(schema.syncJobs)
    .values({
      integrationAccountId: account.id,
      provider: account.provider,
      trigger,
      status: "running",
      startedAt: new Date(),
    })
    .returning();

  try {
    const incoming = await fetchExternalEvents(account);
    const source = EVENT_SOURCE[account.provider];
    const ids = incoming.map((e) => e.externalId);
    const stored = ids.length
      ? await db
          .select({
            id: schema.events.id,
            externalId: schema.events.externalId,
            title: schema.events.title,
            description: schema.events.description,
            startsAt: schema.events.startsAt,
            endsAt: schema.events.endsAt,
            onlineUrl: schema.events.onlineUrl,
            deletedAt: schema.events.deletedAt,
          })
          .from(schema.events)
          .where(and(eq(schema.events.source, source), inArray(schema.events.externalId, ids)))
      : [];
    const plan = planSync(
      stored.map((s) => ({ ...s, externalId: s.externalId!, deleted: !!s.deletedAt })),
      incoming,
    );

    const [type] = await db.select().from(schema.eventTypes).where(eq(schema.eventTypes.key, account.defaultEventType));
    if (!type) throw new Error(`Loại sự kiện mặc định không tồn tại: ${account.defaultEventType}`);
    for (const e of plan.create) {
      const [row] = await db
        .insert(schema.events)
        .values({
          eventTypeId: type.id,
          title: e.title,
          description: e.description,
          startsAt: e.startsAt,
          endsAt: e.endsAt,
          onlineUrl: e.onlineUrl,
          visibility: account.defaultVisibility,
          source,
          externalId: e.externalId,
        })
        .onConflictDoNothing() // (source, external_id) is unique: a concurrent run cannot duplicate
        .returning({ id: schema.events.id });
      if (row && account.defaultVisibility === "assigned") {
        await db
          .insert(schema.eventAssignees)
          .values({ eventId: row.id, userId: account.userId, roleInEvent: "owner" })
          .onConflictDoNothing();
      }
    }
    for (const u of plan.update) {
      await db
        .update(schema.events)
        .set({
          title: u.event.title,
          description: u.event.description,
          startsAt: u.event.startsAt,
          endsAt: u.event.endsAt,
          onlineUrl: u.event.onlineUrl,
          deletedAt: null,
        })
        .where(eq(schema.events.id, u.id));
    }
    if (plan.remove.length) {
      await db.update(schema.events).set({ deletedAt: new Date() }).where(inArray(schema.events.id, plan.remove));
    }

    await db
      .update(schema.syncJobs)
      .set({
        status: "completed",
        createdCount: plan.create.length,
        updatedCount: plan.update.length + plan.remove.length,
        skippedCount: plan.skipped,
        finishedAt: new Date(),
      })
      .where(eq(schema.syncJobs.id, job.id));
    await db
      .update(schema.integrationAccounts)
      .set({ lastSyncedAt: new Date(), status: "active" })
      .where(eq(schema.integrationAccounts.id, account.id));
    if (actorUserId) {
      await writeAudit({
        actorUserId,
        action: "sync.run",
        entityType: "integration",
        entityId: account.id,
        metadata: { trigger },
      });
    }
    return {
      created: plan.create.length,
      updated: plan.update.length,
      removed: plan.remove.length,
      skipped: plan.skipped,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db
      .update(schema.syncJobs)
      .set({ status: "failed", errorMessage: message.slice(0, 500), finishedAt: new Date() })
      .where(eq(schema.syncJobs.id, job.id));
    if (error instanceof TokenExpiredError) {
      await db
        .update(schema.integrationAccounts)
        .set({ status: "expired" })
        .where(eq(schema.integrationAccounts.id, account.id));
    } else {
      await db
        .update(schema.integrationAccounts)
        .set({ status: "error" })
        .where(eq(schema.integrationAccounts.id, account.id));
    }
    throw error;
  }
}

export async function syncAllActive() {
  const accounts = await db
    .select({ id: schema.integrationAccounts.id, provider: schema.integrationAccounts.provider })
    .from(schema.integrationAccounts)
    .where(inArray(schema.integrationAccounts.status, ["active", "error"]));
  const results: { id: string; ok: boolean; message?: string }[] = [];
  for (const a of accounts) {
    if (!providerConfigured(a.provider)) continue;
    try {
      await runSync(a.id, "schedule");
      results.push({ id: a.id, ok: true });
    } catch (error) {
      results.push({ id: a.id, ok: false, message: error instanceof Error ? error.message : String(error) });
    }
  }
  return results;
}
