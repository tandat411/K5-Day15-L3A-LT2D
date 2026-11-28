"use client";

import { useOptimistic, useTransition } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { setStaffCohort } from "./actions";

// One chip per khoá: filled = this coach / lab coach / mentor works with that khoá. Click to toggle.
export function StaffCohortToggles({ userId, all, mine }: { userId: string; all: string[]; mine: string[] }) {
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(mine);
  if (all.length === 0) return <span className="text-muted-foreground text-xs">Chưa có khoá nào</span>;
  return (
    <div className="flex flex-wrap gap-1" aria-busy={pending}>
      {all.map((c) => {
        const on = current.includes(c);
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            title={on ? `Bỏ khỏi khoá ${c}` : `Thêm vào khoá ${c}`}
            onClick={() =>
              startTransition(async () => {
                setCurrent(on ? current.filter((x) => x !== c) : [...current, c]);
                const data = new FormData();
                data.set("userId", userId);
                data.set("cohort", c);
                data.set("on", on ? "0" : "1");
                const r = await setStaffCohort(null, data);
                if (!r.ok) toast.error(r.message);
              })
            }
            className={cn(
              "flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-xs font-medium transition-colors",
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "text-muted-foreground hover:border-primary/50 hover:text-foreground border-dashed",
            )}
          >
            {on ? <Check className="size-3" aria-hidden /> : <Plus className="size-3" aria-hidden />}
            {c}
          </button>
        );
      })}
    </div>
  );
}
