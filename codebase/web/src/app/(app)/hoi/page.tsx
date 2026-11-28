import type { Metadata } from "next";
import { modelConfigured } from "@/lib/ai";
import { remainingToday } from "@/lib/assistant/run";
import { vnNow } from "@/lib/datetime";
import { can } from "@/lib/permissions";
import { requirePagePermission } from "@/lib/session";
import { HoiShell } from "./hoi-shell";

export const metadata: Metadata = { title: "Hỏi lịch" };

export default async function HoiPage({ searchParams }: PageProps<"/hoi">) {
  const user = await requirePagePermission("assistant:ask");
  const q = (await searchParams).q;
  return (
    <HoiShell
      userId={user.id}
      firstName={user.name.trim().split(/\s+/).at(-1) ?? user.name}
      dayKey={vnNow().dayKey}
      remaining={await remainingToday(user)}
      canAskOthers={can(user.roles, "assistant:ask_others")}
      aiReady={modelConfigured()}
      initialQuestion={typeof q === "string" ? q.slice(0, 300) : ""}
    />
  );
}
