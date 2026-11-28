"use server";
// A user's own notice state: "seen" and "Tôi đã đăng ký xong". Only notices visible to them can be marked.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { activeNoticesFor, markSeen, setDone } from "@/lib/notices";
import { requireUser } from "@/lib/session";

export type MarkResult = { ok: boolean; message: string };

export async function markNoticeDone(_prev: MarkResult | null, fd: FormData): Promise<MarkResult> {
  const user = await requireUser();
  const id = z.string().uuid().safeParse(fd.get("id"));
  const done = fd.get("done") === "1";
  if (!id.success) return { ok: false, message: "Dữ liệu không hợp lệ" };
  const visible = await activeNoticesFor(user);
  if (!visible.some((x) => x.id === id.data)) return { ok: false, message: "Thông báo đã hết hạn" };
  await setDone(user.id, id.data, done);
  revalidatePath("/thong-bao");
  revalidatePath("/dashboard");
  return { ok: true, message: done ? "Đã ghi nhận — bạn sẽ không bị nhắc nữa" : "Đã bỏ đánh dấu" };
}

export async function markNoticesSeen(ids: string[]) {
  const user = await requireUser();
  const valid = z.array(z.string().uuid()).max(100).safeParse(ids);
  if (!valid.success) return;
  const visible = new Set((await activeNoticesFor(user)).map((x) => x.id));
  await markSeen(
    user.id,
    valid.data.filter((id) => visible.has(id)),
  );
}
