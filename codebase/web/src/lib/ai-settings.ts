// AI settings an admin changes in the app (/admin/ai) — pure, unit-tested in ai-settings.test.ts.
// Provider and API key stay in .env (never in the database or the page). The app stores only:
// which AI features are on, the model name, how many questions each role may ask per day and the
// monthly token budget. Over budget → no model call, the code-built answer is used instead.
import { z } from "zod";
import { ROLE_KEYS, type RoleKey } from "@/lib/permissions";

export const AI_FEATURES = ["ask", "image", "lesson"] as const;
export type AiFeature = (typeof AI_FEATURES)[number];
export const FEATURE_LABEL: Record<AiFeature, string> = {
  ask: "Hỏi lịch",
  image: "Đọc ảnh lịch",
  lesson: "Gợi ý bài học trước",
};

export type AiSettings = {
  askEnabled: boolean; // off → "Hỏi lịch" still answers from the timetable, without the model
  imageEnabled: boolean; // admin: read a schedule photo/poster into an import draft
  lessonEnabled: boolean; // key points + YouTube searches for each pre-class lesson
  model: string | null; // null = MODEL_NAME from .env
  imageModel: string | null; // model for reading images; null = same as `model`
  dailyLimits: Record<RoleKey, number>; // questions per person per day; 0 = cannot ask
  monthlyTokenBudget: number; // tokens in + out, all features; 0 = no limit
};

// Starting values until an admin saves the form. Budget is (tự ước tính): ~2M tokens a month is about
// 1,000 questions at ~2k tokens each.
export const DEFAULT_AI_SETTINGS: AiSettings = {
  askEnabled: true,
  imageEnabled: true,
  lessonEnabled: true,
  model: null,
  imageModel: null,
  dailyLimits: { admin: 200, staff: 50, lecturer: 50, mentor: 50, lab_coach: 50, student: 20, guest: 0 },
  monthlyTokenBudget: 2_000_000,
};

const limit = z.coerce.number().int().min(0).max(1000);
const modelId = z
  .string()
  .trim()
  .max(80)
  .regex(/^[A-Za-z0-9._:-]*$/, "Tên model chỉ gồm chữ, số và . - _ :")
  .transform((v) => v || null)
  .nullable();
export const aiSettingsSchema = z.object({
  askEnabled: z.boolean(),
  imageEnabled: z.boolean(),
  lessonEnabled: z.boolean(),
  // Model ids look like "gemini-3.5-flash-lite", "gpt-4.1-mini", "claude-haiku-…": letters, digits, . - _ :
  model: modelId,
  imageModel: modelId,
  dailyLimits: z.object(Object.fromEntries(ROLE_KEYS.map((r) => [r, limit])) as Record<RoleKey, typeof limit>),
  monthlyTokenBudget: z.coerce.number().int().min(0).max(1_000_000_000),
});

// Stored JSON → settings. Missing or broken fields fall back to the defaults (new fields added later
// don't break an old row).
export function readAiSettings(raw: unknown, defaults: AiSettings = DEFAULT_AI_SETTINGS): AiSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const limits = (r.dailyLimits && typeof r.dailyLimits === "object" ? r.dailyLimits : {}) as Record<string, unknown>;
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : d);
  return {
    askEnabled: typeof r.askEnabled === "boolean" ? r.askEnabled : defaults.askEnabled,
    imageEnabled: typeof r.imageEnabled === "boolean" ? r.imageEnabled : defaults.imageEnabled,
    lessonEnabled: typeof r.lessonEnabled === "boolean" ? r.lessonEnabled : defaults.lessonEnabled,
    model: typeof r.model === "string" && r.model ? r.model : defaults.model,
    imageModel: typeof r.imageModel === "string" && r.imageModel ? r.imageModel : defaults.imageModel,
    dailyLimits: Object.fromEntries(ROLE_KEYS.map((k) => [k, num(limits[k], defaults.dailyLimits[k])])) as Record<
      RoleKey,
      number
    >,
    monthlyTokenBudget: num(r.monthlyTokenBudget, defaults.monthlyTokenBudget),
  };
}

// Someone with several roles gets the most generous limit.
export function dailyLimitFor(roles: readonly RoleKey[], s: AiSettings): number {
  return roles.reduce((max, r) => Math.max(max, s.dailyLimits[r] ?? 0), 0);
}

export type BudgetLevel = "unlimited" | "ok" | "warn" | "over";
export const BUDGET_WARN_RATIO = 0.8;

export function budgetState(used: number, budget: number): { level: BudgetLevel; ratio: number; left: number } {
  if (budget <= 0) return { level: "unlimited", ratio: 0, left: Infinity };
  const ratio = used / budget;
  return {
    level: ratio >= 1 ? "over" : ratio >= BUDGET_WARN_RATIO ? "warn" : "ok",
    ratio,
    left: Math.max(0, budget - used),
  };
}

// May this feature call the model right now? (key configured is checked by the caller)
export function aiAllowed(
  feature: AiFeature,
  s: AiSettings,
  usedThisMonth: number,
): { ok: true } | { ok: false; reason: "off" | "budget" } {
  const on = feature === "ask" ? s.askEnabled : feature === "image" ? s.imageEnabled : s.lessonEnabled;
  if (!on) return { ok: false, reason: "off" };
  if (budgetState(usedThisMonth, s.monthlyTokenBudget).level === "over") return { ok: false, reason: "budget" };
  return { ok: true };
}

// Which model a feature uses: its own setting → the general one → (null) MODEL_NAME in .env.
export function modelFor(feature: AiFeature, s: AiSettings): string | null {
  return (feature === "image" ? s.imageModel : null) || s.model;
}

// "2026-11-28" → "2026-11-01": the budget resets on the 1st, Vietnam time.
export const monthStartKey = (dayKey: string) => `${dayKey.slice(0, 7)}-01`;
