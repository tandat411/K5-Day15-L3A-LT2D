"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteEvent } from "./actions";

// Destructive action: two steps (Xoá → Xác nhận xoá).
export function DeleteEventButton({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <Button variant="destructive" onClick={() => setConfirming(true)}>
        <Trash2 /> Xoá
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="destructive"
        disabled={pending}
        onClick={() => {
          const data = new FormData();
          data.set("id", id);
          startTransition(async () => {
            const result = await deleteEvent(null, data);
            if (result && !result.ok) toast.error(result.message);
          });
        }}
      >
        {pending && <Loader2 className="animate-spin" />} Xác nhận xoá
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Huỷ
      </Button>
    </div>
  );
}
