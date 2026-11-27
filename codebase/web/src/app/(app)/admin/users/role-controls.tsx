"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoleKey } from "@/lib/permissions";
import { createUser, grantRole, revokeRole, type ActionResult } from "./actions";

const selectClass = "border-input bg-background h-8 rounded-lg border px-2 text-sm";

function useResultToast(state: ActionResult | null) {
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

export function GrantRoleForm({ userId, roleKeys }: { userId: string; roleKeys: RoleKey[] }) {
  const [state, action, pending] = useActionState(grantRole, null);
  useResultToast(state);
  if (roleKeys.length === 0) return <span className="text-muted-foreground text-xs">Đã có mọi vai trò</span>;
  return (
    <form action={action} className="flex gap-2">
      <input type="hidden" name="userId" value={userId} />
      <select name="roleKey" className={selectClass} aria-label="Chọn vai trò">
        {roleKeys.map((k) => (
          <option key={k} value={k}>
            {k}
          </option>
        ))}
      </select>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : "Cấp"}
      </Button>
    </form>
  );
}

// Destructive: two-step confirmation (click, then confirm).
export function RevokeRoleButton({ userId, roleKey }: { userId: string; roleKey: RoleKey }) {
  const [state, action, pending] = useActionState(revokeRole, null);
  const [confirming, setConfirming] = useState(false);
  useResultToast(state);
  if (!confirming) {
    return (
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Thu hồi vai trò ${roleKey}`}
        onClick={() => setConfirming(true)}
      >
        <X />
      </Button>
    );
  }
  return (
    <form action={action} className="flex items-center gap-1">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="roleKey" value={roleKey} />
      <Button type="submit" variant="destructive" size="xs" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : `Thu hồi ${roleKey}?`}
      </Button>
      <Button type="button" variant="ghost" size="xs" onClick={() => setConfirming(false)}>
        Huỷ
      </Button>
    </form>
  );
}

export function CreateUserForm({ roleKeys }: { roleKeys: RoleKey[] }) {
  const [state, action, pending] = useActionState(createUser, null);
  useResultToast(state);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tạo tài khoản</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="new-name">Họ tên</Label>
            <Input id="new-name" name="name" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="new-email">Email</Label>
            <Input id="new-email" name="email" type="email" required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="new-password">Mật khẩu tạm (≥ 10 ký tự)</Label>
            <Input
              id="new-password"
              name="password"
              type="password"
              minLength={10}
              required
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="new-role">Vai trò</Label>
            <select id="new-role" name="roleKey" defaultValue="student" className={`${selectClass} w-full`}>
              {roleKeys.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />} Tạo tài khoản
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
