// Serve a stored file after checking who may read it. Images: any signed-in user.
// CSV uploads and error reports: only people allowed to import CSV.
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { getObject } from "@/lib/storage";

export const dynamic = "force-dynamic";

const IMAGE_PURPOSES = new Set(["workshop_cover", "mentor_avatar", "course_image"]);

export async function GET(_request: Request, ctx: RouteContext<"/api/files/[id]">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });

  const [file] = await db
    .select()
    .from(schema.files)
    .where(and(eq(schema.files.id, id), isNull(schema.files.deletedAt)));
  if (!file) return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });

  // Schedule images read by AI are shown inline, but only to people allowed to import (like CSV uploads).
  const isImage = IMAGE_PURPOSES.has(file.purpose) || file.purpose === "schedule_image";
  if (!IMAGE_PURPOSES.has(file.purpose) && !can(user.roles, "csv:import"))
    return NextResponse.json({ error: "Không tìm thấy" }, { status: 404 });

  let bytes: Uint8Array;
  try {
    bytes = await getObject(file.storageKey);
  } catch {
    return NextResponse.json({ error: "File không còn trong kho lưu trữ" }, { status: 410 });
  }
  const safeName = file.originalName.replace(/[^\w.\-]+/g, "_");
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(bytes.length),
      "Cache-Control": isImage ? "private, max-age=3600" : "private, no-store",
      "Content-Disposition": `${isImage ? "inline" : "attachment"}; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
