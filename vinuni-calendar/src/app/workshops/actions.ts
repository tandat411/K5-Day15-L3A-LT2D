"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/rbac";
import { db } from "@/lib/db";

export async function registerWorkshop(workshopId: string) {
  const user = await requireUser();
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Workshop" WHERE "id" = ${workshopId} FOR UPDATE`;
    const workshop = await tx.workshop.findUnique({ where: { id: workshopId }, include: { event: true } });
    if (!workshop || !workshop.registrationOpen || workshop.event.startsAt < new Date()) return { ok: false, message: "Workshop không còn mở đăng ký." };
    const existing = await tx.workshopRegistration.findUnique({ where: { workshopId_userId: { workshopId, userId: user.id } } });
    if (existing) return { ok: true, message: "Bạn đã đăng ký workshop này." };
    const count = await tx.workshopRegistration.count({ where: { workshopId, status: "registered" } });
    if (workshop.capacity && count >= workshop.capacity) return { ok: false, message: "Workshop đã đủ chỗ." };
    await tx.workshopRegistration.create({ data: { workshopId, userId: user.id } });
    await tx.auditLog.create({ data: { actorId: user.id, action: "workshop.register", entityType: "workshop", entityId: workshopId } });
    return { ok: true, message: "Bạn đã đăng ký workshop." };
  });
  revalidatePath("/workshops");
  return result;
}
