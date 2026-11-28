"use server";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { callModel, listProviderModels, modelConfigured } from "@/lib/ai";
import { saveAiSettings } from "@/lib/ai-config";
import { aiSettingsSchema } from "@/lib/ai-settings";
import { writeAudit } from "@/lib/audit";
import { env } from "@/lib/env";
import { ROLE_KEYS } from "@/lib/permissions";
import { ForbiddenError, requirePermission } from "@/lib/session";

export type AiResult = { ok: boolean; message: string };

export async function saveAiSettingsAction(_prev: AiResult | null, formData: FormData): Promise<AiResult> {
  let user: { id: string };
  try {
    user = await requirePermission("ai:manage");
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
  const parsed = aiSettingsSchema.safeParse({
    askEnabled: formData.get("askEnabled") === "on",
    imageEnabled: formData.get("imageEnabled") === "on",
    lessonEnabled: formData.get("lessonEnabled") === "on",
    model: String(formData.get("model") ?? ""),
    imageModel: String(formData.get("imageModel") ?? ""),
    dailyLimits: Object.fromEntries(ROLE_KEYS.map((r) => [r, formData.get(`limit_${r}`) || 0])),
    monthlyTokenBudget: String(formData.get("monthlyTokenBudget") ?? "0").replace(/[\s.,_]/g, "") || 0,
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  await saveAiSettings(parsed.data, user.id);
  await writeAudit({ actorUserId: user.id, action: "ai.settings", entityType: "app_settings", metadata: parsed.data });
  revalidatePath("/admin/ai");
  revalidatePath("/hoi");
  revalidatePath("/admin/import");
  return { ok: true, message: "Đã lưu cài đặt AI" };
}

const MODEL_ID = /^[A-Za-z0-9._:-]{1,80}$/;

async function manager(): Promise<{ id: string } | AiResult> {
  try {
    return await requirePermission("ai:manage");
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
}

// "Kiểm tra kết nối": one tiny call with the chosen model. Its tokens are logged (feature "test") and
// count toward the monthly budget like any other call.
export async function testAiConnection(model: string): Promise<AiResult> {
  const user = await manager();
  if ("ok" in user) return user;
  const chosen = model.trim() || null;
  if (chosen && !MODEL_ID.test(chosen)) return { ok: false, message: "Tên model không hợp lệ" };
  if (!modelConfigured(chosen))
    return { ok: false, message: "Chưa có API key — dán key vào MODEL_API_KEY trong .env rồi khởi động lại server" };
  const started = Date.now();
  try {
    const reply = await callModel('Reply with this JSON only: {"ok":true}', "ping", { model: chosen });
    const ms = Date.now() - started;
    await db.insert(schema.assistantRequests).values({
      userId: user.id,
      feature: "test",
      provider: env().MODEL_PROVIDER,
      model: reply?.model ?? chosen,
      tokensIn: reply?.tokensIn ?? 0,
      tokensOut: reply?.tokensOut ?? 0,
      latencyMs: ms,
      outcome: "ai",
    });
    revalidatePath("/admin/ai");
    return {
      ok: true,
      message: `Kết nối được ${reply?.model} · ${(ms / 1000).toFixed(1)} s · ${(reply?.tokensIn ?? 0) + (reply?.tokensOut ?? 0)} token`,
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "";
    const status = detail.match(/Model API (\d{3})/)?.[1];
    return {
      ok: false,
      message:
        status === "400" || status === "403"
          ? "Key không hợp lệ hoặc chưa được bật Gemini API"
          : status === "404"
            ? "Model không tồn tại hoặc key không dùng được model này"
            : status === "429"
              ? "Vượt hạn mức của Google (quota) — thử lại sau hoặc đổi model"
              : "Không gọi được AI — kiểm tra mạng / key",
    };
  }
}

export async function loadProviderModels(): Promise<
  { ok: true; models: { id: string; label: string }[] } | { ok: false; message: string }
> {
  const user = await manager();
  if ("ok" in user) return { ok: false, message: user.message };
  try {
    const models = await listProviderModels();
    if (!models) return { ok: false, message: "Cần MODEL_PROVIDER=gemini và API key trong .env" };
    return { ok: true, models };
  } catch {
    return { ok: false, message: "Không lấy được danh sách — kiểm tra key" };
  }
}
