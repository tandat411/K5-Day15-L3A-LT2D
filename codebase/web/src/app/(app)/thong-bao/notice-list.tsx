"use client";

import { useEffect, useState } from "react";
import { NoticeCard, type NoticeView } from "@/components/notice-card";
import { cn } from "@/lib/utils";
import { markNoticesSeen } from "./actions";

type Tab = "todo" | "news" | "done";

export function NoticeList({ notices, unseen }: { notices: NoticeView[]; unseen: string[] }) {
  // Opening this page counts as reading what is listed.
  useEffect(() => {
    if (unseen.length) void markNoticesSeen(unseen);
  }, [unseen]);

  const lists: Record<Tab, NoticeView[]> = {
    todo: notices.filter((n) => n.kind === "registration" && !n.done),
    news: notices.filter((n) => n.kind !== "registration"),
    done: notices.filter((n) => n.kind === "registration" && n.done),
  };
  const [tab, setTab] = useState<Tab>(lists.todo.length ? "todo" : "news");
  const labels: [Tab, string][] = [
    ["todo", "Cần làm"],
    ["news", "Bảng tin"],
    ["done", "Đã xong"],
  ];
  const empty = {
    todo: "Không có việc nào cần đăng ký. 🎉",
    news: "Chưa có tin nào.",
    done: "Chưa có việc nào bạn đánh dấu đã xong.",
  };

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Nhóm thông báo" className="bg-muted grid grid-cols-3 gap-1 rounded-lg p-1">
        {labels.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "flex items-center justify-center gap-1 rounded-md py-2 text-sm font-medium",
              tab === key ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
            )}
          >
            {label}
            {key !== "done" && lists[key].length > 0 && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-[10px]",
                  key === "todo" ? "bg-brand-red text-white" : "bg-secondary text-primary",
                )}
              >
                {lists[key].length}
              </span>
            )}
          </button>
        ))}
      </div>
      {lists[tab].length === 0 ? (
        <p className="text-muted-foreground bg-card rounded-xl border border-dashed p-8 text-center text-sm">
          {empty[tab]}
        </p>
      ) : (
        <ul className="space-y-3">
          {lists[tab].map((n) => (
            <li key={n.id}>
              <NoticeCard n={n} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
