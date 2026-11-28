"use client";

import { useActionState, useEffect, useState } from "react";
import { BellRing, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteNotice, remindNotice, type NoticeResult } from "../actions";

function useToast(state: NoticeResult | null) {
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

export function RemindButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(remindNotice, null);
  useToast(state);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <BellRing />} Nhắc người chưa xong
      </Button>
    </form>
  );
}

// Destructive: two-step confirmation.
export function DeleteNoticeButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(deleteNotice, null);
  const [confirming, setConfirming] = useState(false);
  useToast(state);
  if (!confirming)
    return (
      <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(true)}>
        <Trash2 /> Xoá
      </Button>
    );
  return (
    <form action={action} className="flex gap-1">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="sm" variant="destructive" disabled={pending}>
        Xoá thông báo?
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)}>
        Huỷ
      </Button>
    </form>
  );
}
