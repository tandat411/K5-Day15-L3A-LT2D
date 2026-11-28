// Server → client shape of a notice card (dates become labels / hours left).
import type { NoticeView } from "@/components/notice-card";
import { formatVnDateTime } from "@/lib/datetime";
import type { MyNotice } from "@/lib/notices";

export function toNoticeView(n: MyNotice, now: Date): NoticeView {
  return {
    id: n.id,
    title: n.title,
    body: n.body,
    kind: n.kind,
    importance: n.importance,
    linkUrl: n.linkUrl,
    endsLabel: formatVnDateTime(n.endsAt),
    hoursLeft: Math.max(0, Math.floor((n.endsAt.getTime() - now.getTime()) / 3_600_000)),
    pinned: n.pinned,
    done: n.done,
  };
}
