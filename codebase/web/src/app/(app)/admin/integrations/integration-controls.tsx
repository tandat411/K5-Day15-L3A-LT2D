"use client";

import { useState, useTransition } from "react";
import { Loader2, RefreshCw, Unplug } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { connectDiscordAction, disconnect, syncNow, updateSettings, type IntegrationResult } from "./actions";

const selectClass = "border-input bg-background h-8 rounded-lg border px-2 text-sm";

function notify(r: IntegrationResult) {
  if (r.ok) toast.success(r.message);
  else toast.error(r.message);
}

export function SyncNowButton({ accountId }: { accountId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() => startTransition(async () => notify(await syncNow(accountId)))}
    >
      {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />} Đồng bộ ngay
    </Button>
  );
}

export function DisconnectButton({ accountId }: { accountId: string }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
        <Unplug /> Ngắt
      </Button>
    );
  }
  return (
    <span className="flex gap-1">
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        onClick={() => startTransition(async () => notify(await disconnect(accountId)))}
      >
        Xác nhận ngắt & xoá token
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
        Huỷ
      </Button>
    </span>
  );
}

export function ConnectDiscordButton({ disabled }: { disabled: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      disabled={disabled || pending}
      onClick={() => startTransition(async () => notify(await connectDiscordAction()))}
    >
      {pending && <Loader2 className="animate-spin" />} Kết nối bot Discord
    </Button>
  );
}

export function SettingsForm(props: {
  accountId: string;
  type: string;
  visibility: string;
  types: { key: string; label: string }[];
}) {
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-wrap items-center gap-2 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(async () => notify(await updateSettings(null, data)));
      }}
    >
      <input type="hidden" name="accountId" value={props.accountId} />
      <label className="flex items-center gap-1">
        Loại
        <select name="defaultEventType" defaultValue={props.type} className={selectClass}>
          {props.types.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-1">
        Ai xem
        <select name="defaultVisibility" defaultValue={props.visibility} className={selectClass}>
          <option value="assigned">Chỉ người kết nối + admin/staff</option>
          <option value="internal">Mọi người đã đăng nhập</option>
          <option value="public">Công khai</option>
        </select>
      </label>
      <Button size="sm" variant="outline" type="submit" disabled={pending}>
        Lưu
      </Button>
    </form>
  );
}
