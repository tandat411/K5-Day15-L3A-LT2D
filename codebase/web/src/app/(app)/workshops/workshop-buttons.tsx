"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelRegistration, deleteWorkshop, registerWorkshop, type WorkshopResult } from "./actions";

function run(action: (p: WorkshopResult | null, f: FormData) => Promise<WorkshopResult>, id: string) {
  const data = new FormData();
  data.set("id", id);
  return action(null, data).then((r) => {
    if (r?.ok) toast.success(r.message);
    else if (r) toast.error(r.message);
  });
}

export function RegisterButtons({
  id,
  myStatus,
  canRegister,
}: {
  id: string;
  myStatus: string | null;
  canRegister: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const active = myStatus === "registered" || myStatus === "waitlisted";

  if (!active) {
    return (
      <Button disabled={pending || !canRegister} onClick={() => startTransition(() => run(registerWorkshop, id))}>
        {pending && <Loader2 className="animate-spin" />} Đăng ký
      </Button>
    );
  }
  if (!confirming) {
    return (
      <Button variant="outline" onClick={() => setConfirming(true)}>
        Huỷ đăng ký
      </Button>
    );
  }
  return (
    <div className="flex gap-2">
      <Button
        variant="destructive"
        disabled={pending}
        onClick={() => startTransition(() => run(cancelRegistration, id).then(() => setConfirming(false)))}
      >
        {pending && <Loader2 className="animate-spin" />} Xác nhận huỷ
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Không
      </Button>
    </div>
  );
}

export function DeleteWorkshopButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button variant="destructive" onClick={() => setConfirming(true)}>
        <Trash2 /> Xoá workshop
      </Button>
    );
  }
  return (
    <div className="flex gap-2">
      <Button variant="destructive" disabled={pending} onClick={() => startTransition(() => run(deleteWorkshop, id))}>
        {pending && <Loader2 className="animate-spin" />} Xác nhận xoá
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Huỷ
      </Button>
    </div>
  );
}
