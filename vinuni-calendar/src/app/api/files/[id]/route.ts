import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getIdentity } from "@/lib/rbac";
import { readStoredBytes } from "@/lib/storage";

export const runtime = "nodejs";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getIdentity();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const file = await db.storedFile.findUnique({ where: { id } });
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const workshop = await db.workshop.findFirst({ where: { coverFileId: file.id }, include: { event: { include: { assignees: true } } } });
  const canView = user.roles.includes("admin") || user.roles.includes("staff") || Boolean(workshop && (workshop.event.visibility === "public" || workshop.event.assignees.some((assignment) => assignment.userId === user.id)));
  if (!canView) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const bytes = await readStoredBytes(file.objectKey);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": file.mimeType, "Content-Length": String(file.size), "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
