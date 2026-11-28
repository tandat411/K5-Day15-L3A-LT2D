import { describe, expect, it } from "vitest";
import {
  aiAllowed,
  aiSettingsSchema,
  budgetState,
  dailyLimitFor,
  DEFAULT_AI_SETTINGS,
  modelFor,
  monthStartKey,
  readAiSettings,
} from "./ai-settings";

describe("AI settings", () => {
  it("reads stored JSON with defaults for anything missing or broken", () => {
    expect(readAiSettings(null)).toEqual(DEFAULT_AI_SETTINGS);
    const s = readAiSettings({ askEnabled: false, dailyLimits: { student: 5, mentor: -1 }, monthlyTokenBudget: "x" });
    expect(s.askEnabled).toBe(false);
    expect(s.dailyLimits.student).toBe(5);
    expect(s.dailyLimits.mentor).toBe(DEFAULT_AI_SETTINGS.dailyLimits.mentor);
    expect(s.monthlyTokenBudget).toBe(DEFAULT_AI_SETTINGS.monthlyTokenBudget);
  });

  it("validates the admin form: empty model = .env model, odd model names refused", () => {
    const base = { ...DEFAULT_AI_SETTINGS, model: "", imageModel: "" };
    expect(aiSettingsSchema.parse(base).model).toBeNull();
    expect(aiSettingsSchema.safeParse({ ...base, model: "gemini-2.5-flash" }).success).toBe(true);
    expect(aiSettingsSchema.safeParse({ ...base, model: "x; rm -rf" }).success).toBe(false);
    expect(aiSettingsSchema.safeParse({ ...base, monthlyTokenBudget: -1 }).success).toBe(false);
  });

  it("gives the most generous daily limit among a person's roles", () => {
    expect(dailyLimitFor(["student"], DEFAULT_AI_SETTINGS)).toBe(20);
    expect(dailyLimitFor(["student", "mentor"], DEFAULT_AI_SETTINGS)).toBe(50);
    expect(dailyLimitFor(["guest"], DEFAULT_AI_SETTINGS)).toBe(0);
    expect(dailyLimitFor([], DEFAULT_AI_SETTINGS)).toBe(0);
  });

  it("warns at 80% of the monthly budget and stops the model at 100%", () => {
    expect(budgetState(100, 0).level).toBe("unlimited");
    expect(budgetState(799, 1000).level).toBe("ok");
    expect(budgetState(800, 1000).level).toBe("warn");
    expect(budgetState(1000, 1000)).toMatchObject({ level: "over", left: 0 });
    const s = { ...DEFAULT_AI_SETTINGS, monthlyTokenBudget: 1000 };
    expect(aiAllowed("ask", s, 999)).toEqual({ ok: true });
    expect(aiAllowed("ask", s, 1000)).toEqual({ ok: false, reason: "budget" });
    expect(aiAllowed("image", { ...s, imageEnabled: false }, 0)).toEqual({ ok: false, reason: "off" });
    expect(monthStartKey("2026-11-28")).toBe("2026-11-01");
  });

  it("uses the image model for image reading, else the general model (null = .env)", () => {
    const s = { ...DEFAULT_AI_SETTINGS, model: "gemini-3.5-flash-lite", imageModel: "gemini-3.6-flash" };
    expect(modelFor("ask", s)).toBe("gemini-3.5-flash-lite");
    expect(modelFor("image", s)).toBe("gemini-3.6-flash");
    expect(modelFor("image", { ...s, imageModel: null })).toBe("gemini-3.5-flash-lite");
    expect(modelFor("ask", DEFAULT_AI_SETTINGS)).toBeNull();
  });
});

describe("khoá codes", () => {
  it("splits import cells and normalises", async () => {
    const { splitCodes, matchesCohorts } = await import("./cohort-rules");
    expect(splitCodes(" k5; K6 ,k5 ")).toEqual(["K5", "K6"]);
    expect(splitCodes("")).toEqual([]);
    expect(matchesCohorts({ cohorts: ["K5"], roles: ["mentor"] }, ["K6"])).toBe(false);
    expect(matchesCohorts({ cohorts: [], roles: ["admin"] }, ["K6"])).toBe(true);
    expect(matchesCohorts({ cohorts: [], roles: ["mentor"] }, [])).toBe(true);
  });
});
