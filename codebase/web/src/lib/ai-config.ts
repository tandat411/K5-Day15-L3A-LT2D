// AI settings + usage — server side. The pure rules are in ai-settings.ts.
import "server-only";
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { modelConfigured } from "@/lib/ai";
import {
  aiAllowed,
  budgetState,
  DEFAULT_AI_SETTINGS,
  modelFor,
  monthStartKey,
  readAiSettings,
  type AiFeature,
  type AiSettings,
} from "@/lib/ai-settings";
import { parseVnLocal, vnNow } from "@/lib/datetime";
import { env } from "@/lib/env";
import { enqueuePush } from "@/lib/outbox";

const KEY = "ai";

// Before an admin saves the form, the student limit follows ASSISTANT_DAILY_LIMIT in .env.
function defaults(): AiSettings {
  return {
    ...DEFAULT_AI_SETTINGS,
    dailyLimits: { ...DEFAULT_AI_SETTINGS.dailyLimits, student: env().ASSISTANT_DAILY_LIMIT },
  };
}

export async function getAiSettings(): Promise<AiSettings & { updatedAt: Date | null }> {
  const [row] = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, KEY));
  return { ...readAiSettings(row?.value, defaults()), updatedAt: row?.updatedAt ?? null };
}

export async function saveAiSettings(value: AiSettings, userId: string) {
  await db
    .insert(schema.appSettings)
    .values({ key: KEY, value, updatedBy: userId })
    .onConflictDoUpdate({ target: schema.appSettings.key, set: { value, updatedBy: userId, updatedAt: new Date() } });
}

export const monthStart = () => parseVnLocal(`${monthStartKey(vnNow().dayKey)}T00:00`)!;

// Tokens in + out of every AI feature since the 1st of this month (Vietnam time).
export async function tokensThisMonth(): Promise<number> {
  const r = schema.assistantRequests;
  const [row] = await db
    .select({ n: sql<number>`coalesce(sum(${r.tokensIn} + ${r.tokensOut}), 0)::int` })
    .from(r)
    .where(gte(r.createdAt, monthStart()));
  return row.n;
}

// One check before every model call: key in .env, feature on, budget left.
export async function aiGate(
  feature: AiFeature,
): Promise<
  { ok: true; settings: AiSettings } | { ok: false; reason: "off" | "budget" | "no_key"; settings: AiSettings }
> {
  const settings = await getAiSettings();
  if (!modelConfigured(modelFor(feature, settings))) return { ok: false, reason: "no_key", settings };
  const allowed = aiAllowed(feature, settings, await tokensThisMonth());
  return allowed.ok ? { ok: true, settings } : { ok: false, reason: allowed.reason, settings };
}

// After a call: tell the admins once a month when 80% and when 100% of the budget is used
// (push via the outbox: dedupe per month + level, quiet hours respected).
export async function alertBudget(settings: AiSettings) {
  const state = budgetState(await tokensThisMonth(), settings.monthlyTokenBudget);
  if (state.level !== "warn" && state.level !== "over") return;
  const admins = await db
    .select({ id: schema.users.id })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .innerJoin(schema.users, eq(schema.userRoles.userId, schema.users.id))
    .where(and(eq(schema.roles.key, "admin"), isNull(schema.users.deletedAt)));
  const month = monthStartKey(vnNow().dayKey).slice(0, 7);
  const over = state.level === "over";
  await enqueuePush(
    admins.map((a) => ({
      userId: a.id,
      title: over ? "AI đã dùng hết ngân sách token tháng" : "AI đã dùng 80% ngân sách token tháng",
      body: over
        ? "Hỏi lịch đang trả lời theo thời khoá biểu (không gọi AI). Tăng ngân sách trong Cài đặt AI nếu cần."
        : `Đã dùng ${Math.round(state.ratio * 100)}% ngân sách tháng ${month}.`,
      url: "/admin/ai",
      dedupeKey: `ai-budget:${month}:${state.level}:${a.id}`,
    })),
  );
}
