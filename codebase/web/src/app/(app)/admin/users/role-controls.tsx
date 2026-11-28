"use client";

import { useActionState, useEffect, useState } from "react";
import { KeyRound, Loader2, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoleKey } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { createUser, grantRole, resetPassword, revokeRole, updateUserProfile, type ActionResult } from "./actions";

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

export type UserOptions = {
  cohorts: string[];
  levels: string[];
  courses: { id: string; code: string; name: string }[];
};
export type EditableUser = {
  id: string;
  name: string;
  email: string;
  studentCode: string | null;
  cohort: string | null;
  level: string | null;
  roles: string[];
  courseId: string | null; // the student's lớp
  staffCohorts: string[]; // khoá a coach / lab coach / mentor / staff works with
};
const TEAM_ROLES = ["lecturer", "lab_coach", "mentor", "staff"];

// Edit one account: name + MSSV; students → khoá, level, lớp; team → the khoá they work with (several);
// and a separate "set a new password" form (signs the person out everywhere).
export function EditUserDialog({ user, options }: { user: EditableUser; options: UserOptions }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(updateUserProfile, null);
  const [pwState, pwAction, pwPending] = useActionState(resetPassword, null);
  const [cohorts, setCohorts] = useState<string[]>(user.staffCohorts);
  const [extra, setExtra] = useState("");
  const [useCode, setUseCode] = useState(false);
  useResultToast(state, () => setOpen(false));
  useResultToast(pwState);
  const isStudent = user.roles.includes("student");
  const isTeam = user.roles.some((r) => TEAM_ROLES.includes(r));
  const isAdmin = user.roles.includes("admin");
  const p = `edit-${user.id}`;
  const cohortList = [...new Set([...options.cohorts, ...cohorts])];

  return (
    <>
      <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)} aria-label={`Sửa ${user.name}`}>
        <Pencil />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{user.name}</DialogTitle>
            <DialogDescription>
              {user.email} · {user.roles.map(roleLabel).join(", ") || "chưa có vai trò"}
            </DialogDescription>
          </DialogHeader>

          <form action={action} className="space-y-4">
            <input type="hidden" name="userId" value={user.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id={`${p}-name`} label="Họ và tên">
                <Input id={`${p}-name`} name="name" defaultValue={user.name} required />
              </Field>
              <Field id={`${p}-code`} label="MSSV / mã học viên" hint="Đổi MSSV không đổi mật khẩu hiện tại.">
                <Input
                  id={`${p}-code`}
                  name="studentCode"
                  defaultValue={user.studentCode ?? ""}
                  placeholder="V2025001"
                />
              </Field>
            </div>

            {isStudent ? (
              <fieldset className="space-y-2 rounded-lg border p-3">
                <legend className="px-1 text-sm font-semibold">Xếp lớp (học viên)</legend>
                <input type="hidden" name="courseField" value="1" />
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field id={`${p}-cohort`} label="Khoá">
                    <Input
                      id={`${p}-cohort`}
                      name="cohort"
                      list={`${p}-cohorts`}
                      defaultValue={user.cohort ?? ""}
                      placeholder="K5"
                    />
                    <datalist id={`${p}-cohorts`}>
                      {options.cohorts.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </Field>
                  <Field id={`${p}-level`} label="Level">
                    <Input
                      id={`${p}-level`}
                      name="level"
                      list={`${p}-levels`}
                      defaultValue={user.level ?? ""}
                      placeholder="L3"
                    />
                    <datalist id={`${p}-levels`}>
                      {options.levels.map((l) => (
                        <option key={l} value={l} />
                      ))}
                    </datalist>
                  </Field>
                  <Field id={`${p}-course`} label="Lớp">
                    <select
                      id={`${p}-course`}
                      name="courseId"
                      defaultValue={user.courseId ?? ""}
                      className={`${selectClass} h-9 w-full`}
                    >
                      <option value="">— Chưa xếp lớp —</option>
                      {options.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </fieldset>
            ) : (
              <>
                <input type="hidden" name="cohort" value={user.cohort ?? ""} />
                <input type="hidden" name="level" value={user.level ?? ""} />
              </>
            )}

            {isTeam && (
              <fieldset className="space-y-2 rounded-lg border p-3">
                <legend className="px-1 text-sm font-semibold">Khoá tham gia (chọn nhiều)</legend>
                <input type="hidden" name="staffCohortsField" value="1" />
                {cohorts.map((c) => (
                  <input key={c} type="hidden" name="staffCohorts" value={c} />
                ))}
                <div className="flex flex-wrap gap-1.5">
                  {cohortList.map((c) => {
                    const on = cohorts.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setCohorts((l) => (on ? l.filter((x) => x !== c) : [...l, c]))}
                        className={`rounded-full border px-3 py-1 text-sm ${on ? "border-primary bg-primary text-primary-foreground font-medium" : "hover:bg-muted"}`}
                      >
                        {on ? "✓ " : ""}
                        {c}
                      </button>
                    );
                  })}
                </div>
                <div className="flex max-w-xs gap-2">
                  <Input
                    aria-label="Thêm khoá"
                    value={extra}
                    onChange={(e) => setExtra(e.target.value)}
                    placeholder="Khoá khác, VD K6"
                    className="h-8"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const c = extra.trim().toUpperCase().replace(/\s+/g, "");
                      if (c) setCohorts((l) => [...new Set([...l, c])]);
                      setExtra("");
                    }}
                  >
                    <Plus /> Thêm
                  </Button>
                </div>
                <p className="text-muted-foreground text-xs">
                  Người này thấy lịch, bài học trước của các khoá đã chọn và được gợi ý khi admin phân công.
                </p>
              </fieldset>
            )}
            {isAdmin && !isTeam && !isStudent && (
              <p className="text-muted-foreground text-xs">Admin xem và quản lý mọi khoá.</p>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={pending}>
                {pending && <Loader2 className="animate-spin" />} Lưu thông tin
              </Button>
            </div>
          </form>

          <form action={pwAction} className="space-y-2 border-t pt-4">
            <input type="hidden" name="userId" value={user.id} />
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <KeyRound className="size-4" aria-hidden /> Đặt lại mật khẩu
            </p>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field id={`${p}-pw`} label="Mật khẩu mới (≥ 8 ký tự)">
                <Input
                  id={`${p}-pw`}
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  disabled={useCode}
                  placeholder={useCode ? "Dùng MSSV" : ""}
                />
              </Field>
              <Button type="submit" variant="outline" disabled={pwPending}>
                {pwPending && <Loader2 className="animate-spin" />} Đặt mật khẩu
              </Button>
            </div>
            {user.studentCode && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="useStudentCode"
                  checked={useCode}
                  onChange={(e) => setUseCode(e.target.checked)}
                  className="accent-primary"
                />
                Dùng MSSV làm mật khẩu ({user.studentCode})
              </label>
            )}
            <p className="text-muted-foreground text-xs">
              Người dùng bị đăng xuất khỏi mọi thiết bị và đăng nhập lại bằng mật khẩu mới. Mật khẩu không được ghi vào
              nhật ký.
            </p>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
