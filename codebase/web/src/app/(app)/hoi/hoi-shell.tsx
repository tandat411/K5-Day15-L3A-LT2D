"use client";

import dynamic from "next/dynamic";
import type { HoiChatProps } from "./hoi-chat";

// The conversation lives in localStorage (this device, today only), so it renders on the client only.
const HoiChat = dynamic(() => import("./hoi-chat").then((m) => m.HoiChat), {
  ssr: false,
  loading: () => (
    <div className="mx-auto max-w-2xl space-y-3 pt-10" aria-label="Đang tải">
      <div className="bg-muted mx-auto h-6 w-56 animate-pulse rounded" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="bg-muted h-14 animate-pulse rounded-2xl" />
      ))}
    </div>
  ),
});

export function HoiShell(props: HoiChatProps) {
  return <HoiChat {...props} />;
}
