"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { createAnnouncement, deleteAnnouncement, type AnnResult } from "./actions";

const selectClass = "border-input bg-background h-9 w-full rounded-lg border px-2 text-sm";

function useToast(state: AnnResult | null, onOk?: () => void) {
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      onOk?.();
    } else toast.error(state.message);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- react to a new result only
  }, [state]);
}

export function AnnouncementForm(props: {
  courses: { id: string; code: string }[];
  cohorts: string[];
  defaultCohort: string;
  nowLocal: string;
}) {
  const [state, action, pending] = useActionState(createAnnouncement, null);
  const formRef = useRef<HTMLFormElement>(null);
  const [chosen, setChosen] = useState<string[]>(props.defaultCohort ? [props.defaultCohort] : []);
  useToast(state, () => formRef.current?.reset());
  return (
    <form ref={formRef} action={action} className="space-y-3">
      {chosen.map((c) => (
        <input key={c} type="hidden" name="cohorts" value={c} />
      ))}
      <div className="space-y-1.5">
        <Label>Gửi cho học viên khoá</Label>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            aria-pressed={chosen.length === 0}
            onClick={() => setChosen([])}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              chosen.length === 0 ? "border-primary bg-secondary text-primary font-medium" : "hover:bg-muted",
            )}
          >
            Mọi khoá
          </button>
          {props.cohorts.map((c) => {
            const on = chosen.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => setChosen((l) => (on ? l.filter((x) => x !== c) : [...l, c]))}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm",
                  on ? "border-primary bg-primary text-primary-foreground font-medium" : "hover:bg-muted",
                )}
              >
                {on ? "✓ " : ""}
                {c}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="a-channel">Kênh</Label>
          <select id="a-channel" name="channel" defaultValue="discord" className={selectClass}>
            <option value="discord">Discord</option>
            <option value="phoenix">Phoenix</option>
            <option value="email">Email</option>
            <option value="zalo">Zalo</option>
            <option value="other">Khác</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="a-course">Chỉ một lớp (tuỳ chọn)</Label>
          <select id="a-course" name="courseId" defaultValue="" className={selectClass}>
            <option value="">Mọi lớp của khoá</option>
            {props.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="a-posted">Đăng lúc</Label>
          <Input id="a-posted" name="postedAt" type="datetime-local" defaultValue={props.nowLocal} required />
        </div>
      </div>
      <div className="grid gap-2">
        <div className="space-y-1">
          <Label htmlFor="a-author">Người đăng</Label>
          <Input id="a-author" name="author" placeholder="VD: Ban đào tạo, Key coach L3A" required />
        </div>
        <label className="flex h-9 items-center gap-2 text-sm">
          <input type="checkbox" name="official" defaultChecked className="accent-primary size-4" />
          Thông báo chính thức
        </label>
      </div>
      <div className="space-y-1">
        <Label htmlFor="a-content">Nội dung (dán nguyên văn)</Label>
        <textarea
          id="a-content"
          name="content"
          required
          rows={4}
          maxLength={4000}
          placeholder="VD: LAB 28/11 chuyển sang phòng H305, giờ giữ nguyên 14:00."
          className="border-input bg-background w-full rounded-lg border px-3 py-2 text-sm"
        />
        <p className="text-muted-foreground text-xs">
          Ghi rõ ngày dạng dd/mm để trợ lý gắn đúng buổi. Bỏ tick “chính thức” với tin nhắn của học viên — AI không dùng
          tin không chính thức làm nguồn.
        </p>
      </div>
      <Button type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Lưu thông báo
      </Button>
    </form>
  );
}

// Destructive: two-step confirmation.
export function DeleteAnnouncement({ id }: { id: string }) {
  const [state, action, pending] = useActionState(deleteAnnouncement, null);
  const [confirming, setConfirming] = useState(false);
  useToast(state);
  if (!confirming)
    return (
      <Button variant="ghost" size="icon-sm" aria-label="Xoá thông báo" onClick={() => setConfirming(true)}>
        <Trash2 />
      </Button>
    );
  return (
    <form action={action} className="flex gap-1">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="xs" variant="destructive" disabled={pending}>
        Xoá?
      </Button>
      <Button type="button" size="xs" variant="ghost" onClick={() => setConfirming(false)}>
        Huỷ
      </Button>
    </form>
  );
}
