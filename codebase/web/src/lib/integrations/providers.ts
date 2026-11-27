// Integration providers: OAuth URLs, payload → normalized event mappers, retrying fetch,
// and the sync plan (create / update / skip / remove). No DB access here → unit-tested.

export const PROVIDERS = ["microsoft", "google", "discord"] as const;
export type Provider = (typeof PROVIDERS)[number];
export const PROVIDER_LABEL: Record<Provider, string> = {
  microsoft: "Outlook Calendar (Microsoft 365)",
  google: "Google Calendar",
  discord: "Discord (scheduled events)",
};
export const EVENT_SOURCE: Record<Provider, "outlook" | "google" | "discord"> = {
  microsoft: "outlook",
  google: "google",
  discord: "discord",
};

// Minimal scopes: read calendars only (+ identity to know which account was connected).
export const SCOPES = {
  microsoft: ["offline_access", "User.Read", "Calendars.Read"],
  google: ["openid", "email", "https://www.googleapis.com/auth/calendar.readonly"],
} as const;

export function authorizeUrl(
  provider: "microsoft" | "google",
  opts: { clientId: string; redirectUri: string; state: string; tenant?: string },
): string {
  if (provider === "microsoft") {
    const u = new URL(`https://login.microsoftonline.com/${opts.tenant ?? "common"}/oauth2/v2.0/authorize`);
    u.search = new URLSearchParams({
      client_id: opts.clientId,
      response_type: "code",
      redirect_uri: opts.redirectUri,
      response_mode: "query",
      scope: SCOPES.microsoft.join(" "),
      state: opts.state,
    }).toString();
    return u.toString();
  }
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: opts.clientId,
    response_type: "code",
    redirect_uri: opts.redirectUri,
    scope: SCOPES.google.join(" "),
    access_type: "offline", // returns a refresh token
    prompt: "consent",
    state: opts.state,
  }).toString();
  return u.toString();
}

export const TOKEN_URL = {
  microsoft: (tenant: string) => `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`,
  google: () => "https://oauth2.googleapis.com/token",
};

// ---------------------------------------------------------------- normalized events
export type ExternalEvent = {
  externalId: string;
  title: string;
  description: string | null;
  startsAt: Date;
  endsAt: Date;
  onlineUrl: string | null;
  cancelled: boolean;
};

type GraphEvent = {
  id: string;
  subject?: string;
  bodyPreview?: string;
  isCancelled?: boolean;
  isAllDay?: boolean;
  start: { dateTime: string };
  end: { dateTime: string };
  onlineMeeting?: { joinUrl?: string } | null;
};

// Requested with `Prefer: outlook.timezone="UTC"`, so dateTime is UTC without a suffix.
export function mapGraphEvent(e: GraphEvent): ExternalEvent | null {
  if (e.isAllDay) return null; // all-day items are not schedule slots (future work)
  const startsAt = new Date(`${e.start.dateTime.replace(/Z$/, "")}Z`);
  const endsAt = new Date(`${e.end.dateTime.replace(/Z$/, "")}Z`);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) return null;
  return {
    externalId: e.id,
    title: (e.subject || "(không tiêu đề)").slice(0, 200),
    description: e.bodyPreview?.slice(0, 2000) || null,
    startsAt,
    endsAt,
    onlineUrl: httpsOrNull(e.onlineMeeting?.joinUrl),
    cancelled: !!e.isCancelled,
  };
}

type GoogleEvent = {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  hangoutLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
};

export function mapGoogleEvent(e: GoogleEvent): ExternalEvent | null {
  if (e.status === "cancelled") {
    return {
      externalId: e.id,
      title: "",
      description: null,
      startsAt: new Date(0),
      endsAt: new Date(1),
      onlineUrl: null,
      cancelled: true,
    };
  }
  if (!e.start?.dateTime || !e.end?.dateTime) return null; // all-day
  const startsAt = new Date(e.start.dateTime);
  const endsAt = new Date(e.end.dateTime);
  if (Number.isNaN(startsAt.getTime()) || endsAt <= startsAt) return null;
  return {
    externalId: e.id,
    title: (e.summary || "(không tiêu đề)").slice(0, 200),
    description: e.description?.slice(0, 2000) || null,
    startsAt,
    endsAt,
    onlineUrl: httpsOrNull(e.hangoutLink),
    cancelled: false,
  };
}

type DiscordEvent = {
  id: string;
  guild_id: string;
  name: string;
  description?: string | null;
  scheduled_start_time: string;
  scheduled_end_time?: string | null;
  status: number; // 1 scheduled · 2 active · 3 completed · 4 canceled
  entity_metadata?: { location?: string } | null;
};

export function mapDiscordEvent(e: DiscordEvent): ExternalEvent | null {
  const startsAt = new Date(e.scheduled_start_time);
  if (Number.isNaN(startsAt.getTime())) return null;
  // Voice / stage events may have no end time: assume one hour.
  const endsAt = e.scheduled_end_time ? new Date(e.scheduled_end_time) : new Date(startsAt.getTime() + 3_600_000);
  return {
    externalId: e.id,
    title: e.name.slice(0, 200),
    description: e.description?.slice(0, 2000) || null,
    startsAt,
    endsAt: endsAt > startsAt ? endsAt : new Date(startsAt.getTime() + 3_600_000),
    onlineUrl: httpsOrNull(e.entity_metadata?.location) ?? `https://discord.com/events/${e.guild_id}/${e.id}`,
    cancelled: e.status === 4,
  };
}

function httpsOrNull(url: string | null | undefined): string | null {
  return url && /^https:\/\/\S+$/i.test(url) ? url : null;
}

// ---------------------------------------------------------------- sync plan (idempotent)
export type StoredEvent = {
  id: string;
  externalId: string;
  title: string;
  description: string | null;
  startsAt: Date;
  endsAt: Date;
  onlineUrl: string | null;
  deleted: boolean;
};

export type SyncPlan = {
  create: ExternalEvent[];
  update: { id: string; event: ExternalEvent }[];
  remove: string[]; // ids to soft-delete (cancelled at the source)
  skipped: number; // unchanged
};

// Re-running with the same data → everything is "skipped": no duplicates, no writes.
export function planSync(stored: StoredEvent[], incoming: ExternalEvent[]): SyncPlan {
  const byExternal = new Map(stored.map((s) => [s.externalId, s]));
  const plan: SyncPlan = { create: [], update: [], remove: [], skipped: 0 };
  const seen = new Set<string>();
  for (const e of incoming) {
    if (seen.has(e.externalId)) continue; // a page boundary can repeat an item
    seen.add(e.externalId);
    const s = byExternal.get(e.externalId);
    if (e.cancelled) {
      if (s && !s.deleted) plan.remove.push(s.id);
      else plan.skipped++;
      continue;
    }
    if (!s) {
      plan.create.push(e);
      continue;
    }
    const same =
      !s.deleted &&
      s.title === e.title &&
      s.description === e.description &&
      s.onlineUrl === e.onlineUrl &&
      s.startsAt.getTime() === e.startsAt.getTime() &&
      s.endsAt.getTime() === e.endsAt.getTime();
    if (same) plan.skipped++;
    else plan.update.push({ id: s.id, event: e });
  }
  return plan;
}

// ---------------------------------------------------------------- HTTP with retry
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

// Retries network errors, 429 (honours Retry-After) and 5xx with exponential backoff.
// 4xx other than 429 are not retried (bad token, bad request: retrying will not help).
export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  opts: { fetch?: FetchLike; retries?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<Response> {
  const doFetch = opts.fetch ?? fetch;
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const retries = opts.retries ?? 3;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await doFetch(url, init);
      if (res.status !== 429 && res.status < 500) return res;
      lastError = new ProviderError(`HTTP ${res.status}`, res.status);
      if (attempt === retries) break;
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 60) * 1000 : 500 * 2 ** attempt);
    } catch (error) {
      lastError = error;
      if (attempt === retries) break;
      await sleep(500 * 2 ** attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

// Refresh when the access token expires within a minute.
export function needsRefresh(expiresAt: Date | null, now: Date): boolean {
  return !expiresAt || expiresAt.getTime() - now.getTime() < 60_000;
}
