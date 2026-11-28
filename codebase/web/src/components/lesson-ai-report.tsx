"use client";

import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { reportAi } from "@/app/(app)/admin/lessons/actions";

export function ReportAiButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  return (
    <button
      type="button"
      disabled={pending || sent}
      onClick={() =>
        startTransition(async () => {
          const r = await reportAi(id);
          if (r.ok) {
            setSent(true);
            toast.success(r.message);
          } else toast.error(r.message);
        })
      }
      className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs disabled:opacity-60"
    >
      <Flag className="size-3.5" aria-hidden /> {sent ? "Đã báo" : "Báo gợi ý sai"}
    </button>
  );
}
