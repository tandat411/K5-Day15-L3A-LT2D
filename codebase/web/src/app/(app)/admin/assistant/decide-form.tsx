"use client";

import { useActionState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { decideEscalation } from "./actions";

export function DecideForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(decideEscalation, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <textarea
        name="resolution"
        rows={2}
        maxLength={1000}
        placeholder="Thông tin chính thức gửi học viên, VD: LAB 28/11 bắt đầu 14:00 tại H305."
        aria-label="Thông tin chính thức"
        className="border-input bg-background w-full rounded-lg border px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="resolved" size="sm" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Xác nhận & báo học viên
        </Button>
        <Button type="submit" name="decision" value="dismissed" size="sm" variant="ghost" disabled={pending}>
          Bỏ qua
        </Button>
      </div>
    </form>
  );
}
