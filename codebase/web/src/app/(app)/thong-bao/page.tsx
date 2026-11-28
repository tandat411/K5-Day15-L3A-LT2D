import type { Metadata } from "next";
import { vnNow } from "@/lib/datetime";
import { activeNoticesFor } from "@/lib/notices";
import { toNoticeView } from "@/lib/notice-view";
import { requireUser } from "@/lib/session";
import { NoticeList } from "./notice-list";

export const metadata: Metadata = { title: "Thông báo" };

export default async function NoticesPage() {
  const user = await requireUser();
  const notices = await activeNoticesFor(user);
  const { now } = vnNow();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Thông báo</h1>
        <p className="text-muted-foreground text-sm">
          Việc cần đăng ký và tin từ ban tổ chức dành cho bạn. Đăng ký xong thì bấm “Tôi đã đăng ký xong” để không bị
          nhắc.
        </p>
      </div>
      <NoticeList
        notices={notices.map((n) => toNoticeView(n, now))}
        unseen={notices.filter((n) => !n.seen).map((n) => n.id)}
      />
    </div>
  );
}
