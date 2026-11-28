"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { EVENT_TYPE_KEYS, VISIBILITIES } from "@/lib/event-schemas";
import { connectDiscord, providerConfigured, runSync } from "@/lib/integrations/sync";
import { ForbiddenError, requirePermission } from "@/lib/session";

export type IntegrationResult = { ok: boolean; message: string };

async function admin(): Promise<{ id: string } | IntegrationResult> {
  try {
    return await requirePermission("integration:manage");
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
}

export async function connectDiscordAction(): Promise<IntegrationResult> {
  const user = await admin();
  if ("ok" in user) return user;
  if (!providerConfigured("discord"))
    return { ok: false, message: "Chưa đặt DISCORD_BOT_TOKEN và DISCORD_GUILD_ID trong .env" };
  try {
    const account = await connectDiscord(user.id);
    await runSync(account.id, "manual", user.id).catch(() => undefined);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Không kết nối được Discord" };
  }
  revalidatePath("/admin/integrations");
  return { ok: true, message: "Đã kết nối Discord" };
}

export async function syncNow(accountId: string): Promise<IntegrationResult> {
  const user = await admin();
  if ("ok" in user) return user;
  if (!z.string().uuid().safeParse(accountId).success) return { ok: false, message: "Kết nối không hợp lệ" };
  try {
    const r = await runSync(accountId, "manual", user.id);
    revalidatePath("/admin/integrations");
    revalidatePath("/calendar");
    return {
      ok: true,
      message: `Xong: +${r.created} mới · ${r.updated} cập nhật · ${r.removed} gỡ · ${r.skipped} không đổi`,
    };
  } catch (error) {
    revalidatePath("/admin/integrations");
    return { ok: false, message: error instanceof Error ? error.message : "Đồng bộ thất bại" };
  }
}

export async function disconnect(accountId: string): Promise<IntegrationResult> {
  const user = await admin();
  if ("ok" in user) return user;
  if (!z.string().uuid().safeParse(accountId).success) return { ok: false, message: "Kết nối không hợp lệ" };
  // Wipe tokens; keep the row (and its history) with status "revoked". Synced events stay as they are.
  await db
    .update(schema.integrationAccounts)
    .set({ status: "revoked", accessTokenEnc: null, refreshTokenEnc: null, expiresAt: null })
    .where(eq(schema.integrationAccounts.id, accountId));
  await writeAudit({
    actorUserId: user.id,
    action: "integration.disconnect",
    entityType: "integration",
    entityId: accountId,
  });
  revalidatePath("/admin/integrations");
  return { ok: true, message: "Đã ngắt kết nối và xoá token" };
}

const settings = z.object({
  accountId: z.string().uuid(),
  defaultEventType: z.enum(EVENT_TYPE_KEYS),
  defaultVisibility: z.enum(VISIBILITIES),
});

export async function updateSettings(_prev: IntegrationResult | null, formData: FormData): Promise<IntegrationResult> {
  const user = await admin();
  if ("ok" in user) return user;
  const parsed = settings.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Dữ liệu không hợp lệ" };
  await db
    .update(schema.integrationAccounts)
    .set({ defaultEventType: parsed.data.defaultEventType, defaultVisibility: parsed.data.defaultVisibility })
    .where(eq(schema.integrationAccounts.id, parsed.data.accountId));
  await writeAudit({
    actorUserId: user.id,
    action: "integration.settings",
    entityType: "integration",
    entityId: parsed.data.accountId,
    metadata: parsed.data,
  });
  revalidatePath("/admin/integrations");
  return { ok: true, message: "Đã lưu. Áp dụng cho sự kiện tạo mới từ lần đồng bộ sau." };
}
