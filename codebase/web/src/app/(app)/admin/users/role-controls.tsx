"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoleKey } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { createUser, grantRole, revokeRole, updateUserProfile, type ActionResult } from "./actions";

const selectClass = "border-input bg-background h-8 rounded-lg border px-2 text-sm";

function useResultToast(state: ActionResult | null, onSuccess?: () => void) {
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      onSuccess?.();
    } else toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- react to a new result only
  }, [state]);
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
    </div>
  );
}

export function GrantRoleForm({ userId, roleKeys }: { userId: string; roleKeys: RoleKey[] }) {
  const [state, action, pending] = useActionState(grantRole, null);
  useResultToast(state);
  if (roleKeys.length === 0) return null;
  return (
    <form action={action} className="flex gap-1">
      <input type="hidden" name="userId" value={userId} />
      {/* No pre-selected role (least of all Admin): the admin has to pick one on purpose. */}
      <select name="roleKey" required defaultValue="" className={selectClass} aria-label="Chọn vai trò để cấp">
        <option value="" disabled>
          Cấp vai trò…
        </option>
        {[...roleKeys]
          .sort((a, b) => Number(a === "admin") - Number(b === "admin"))
          .map((k) => (
            <option key={k} value={k}>
              {roleLabel(k)}
            </option>
          ))}
      </select>
      <Button type="submit" size="sm" variant="outline" disabled={pending} aria-label="Cấp vai trò">
        {pending ? <Loader2 className="animate-spin" /> : <Plus />}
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
      <button
        type="button"
        aria-label={`Thu hồi vai trò ${roleLabel(roleKey)}`}
        onClick={() => setConfirming(true)}
        className="hover:bg-foreground/10 -mr-1 rounded-full p-0.5"
      >
        <X className="size-3" />
      </button>
    );
  }
  return (
    <form action={action} className="flex items-center gap-1">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="roleKey" value={roleKey} />
      <Button type="submit" variant="destructive" size="xs" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : `Thu hồi ${roleLabel(roleKey)}?`}
      </Button>
      <Button type="button" variant="ghost" size="xs" onClick={() => setConfirming(false)}>
        Huỷ
      </Button>
    </form>
  );
}

function PlacementFields({
  prefix,
  defaults,
}: {
  prefix: string;
  defaults?: { studentCode: string | null; cohort: string | null; level: string | null };
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field id={`${prefix}-code`} label="MSSV">
        <Input
          id={`${prefix}-code`}
          name="studentCode"
          defaultValue={defaults?.studentCode ?? ""}
          placeholder="V2025001"
        />
      </Field>
      <Field id={`${prefix}-cohort`} label="Khóa">
        <Input id={`${prefix}-cohort`} name="cohort" defaultValue={defaults?.cohort ?? ""} placeholder="K5" />
      </Field>
      <Field id={`${prefix}-level`} label="Level">
        <Input id={`${prefix}-level`} name="level" defaultValue={defaults?.level ?? ""} placeholder="L3" />
      </Field>
    </div>
  );
}

export function CreateUserDialog({ roleKeys }: { roleKeys: RoleKey[] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(createUser, null);
  useResultToast(state, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Tạo tài khoản
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tạo tài khoản</DialogTitle>
            <DialogDescription>Mật khẩu để trống thì dùng MSSV làm mật khẩu.</DialogDescription>
          </DialogHeader>
          <form action={action} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="new-name" label="Họ và tên">
                <Input id="new-name" name="name" required autoFocus />
              </Field>
              <Field id="new-email" label="Email">
                <Input id="new-email" name="email" type="email" required />
              </Field>
            </div>
            <PlacementFields prefix="new" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="new-role" label="Vai trò">
                <select id="new-role" name="roleKey" defaultValue="student" className={`${selectClass} w-full`}>
                  {roleKeys.map((k) => (
                    <option key={k} value={k}>
                      {roleLabel(k)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="new-password" label="Mật khẩu (tuỳ chọn)" hint="≥ 8 ký tự, hoặc để trống">
                <Input id="new-password" name="password" type="password" autoComplete="new-password" />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={pending}>
                {pending && <Loader2 className="animate-spin" />} Tạo tài khoản
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function EditUserDialog({
  user,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    studentCode: string | null;
    cohort: string | null;
    level: string | null;
  };
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(updateUserProfile, null);
  useResultToast(state, () => setOpen(false));
  return (
    <>
      <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label={`Sửa ${user.name}`}>
        <Pencil />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Sửa thông tin</DialogTitle>
            <DialogDescription>{user.email}</DialogDescription>
          </DialogHeader>
          <form action={action} className="space-y-3">
            <input type="hidden" name="userId" value={user.id} />
            <Field id={`edit-name-${user.id}`} label="Họ và tên">
              <Input id={`edit-name-${user.id}`} name="name" defaultValue={user.name} required />
            </Field>
            <PlacementFields prefix={`edit-${user.id}`} defaults={user} />
            <p className="text-muted-foreground text-xs">Đổi MSSV không đổi mật khẩu hiện tại.</p>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={pending}>
                {pending && <Loader2 className="animate-spin" />} Lưu
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
