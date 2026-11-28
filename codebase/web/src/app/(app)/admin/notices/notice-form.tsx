"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { countAudience, saveNotice } from "./actions";

export type NoticeDefaults = {
  id?: string;
  title: string;
  body: string;
  kind: string;
  importance: string;
  linkUrl: string;
  startsAt: string; // datetime-local, Vietnam time
  endsAt: string;
  pinned: boolean;
  push: boolean;
  audience: { cohorts: string[]; levels: string[]; courseIds: string[]; roles: string[] };
};
export type AudienceOptions = {
  cohorts: string[];
  levels: string[];
  courses: { id: string; code: string }[];
  roles: { key: string; label: string }[];
};

const selectClass = "border-input bg-background h-9 w-full rounded-lg border px-2 text-sm";

function Chips(props: { name: string; title: string; options: { value: string; label: string }[]; checked: string[] }) {
  if (!props.options.length) return null;
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-muted-foreground text-xs font-medium">{props.title}</legend>
      <div className="flex flex-wrap gap-1.5">
        {props.options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input
              type="checkbox"
              name={props.name}
              value={o.value}
              defaultChecked={props.checked.includes(o.value)}
              className="peer sr-only"
            />
            <span className="peer-checked:border-primary peer-checked:bg-secondary peer-checked:text-primary peer-focus-visible:ring-ring/50 inline-block rounded-full border px-3 py-1 text-xs peer-checked:font-medium peer-focus-visible:ring-3">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function NoticeForm({ defaults, options }: { defaults: NoticeDefaults; options: AudienceOptions }) {
  const [state, action, pending] = useActionState(saveNotice, null);
  const [kind, setKind] = useState(defaults.kind);
  const [size, setSize] = useState<number | null>(null);
  const [, startCount] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const err = (k: string) => state?.fieldErrors?.[k];

  const recount = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!formRef.current) return;
      const fd = new FormData(formRef.current);
      startCount(async () => setSize(await countAudience(fd)));
    }, 300);
  };
  useEffect(() => {
    recount();
    return () => clearTimeout(timer.current);
  }, []);

  return (
    <form ref={formRef} action={action} onChange={recount} className="space-y-5">
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}

      <section className="bg-card space-y-3 rounded-xl border p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="n-kind">Loại</Label>
            <select
              id="n-kind"
              name="kind"
              defaultValue={defaults.kind}
              onChange={(e) => setKind(e.target.value)}
              className={selectClass}
            >
              <option value="registration">Nhắc đăng ký (có link form)</option>
              <option value="info">Thông tin</option>
              <option value="schedule_change">Thay đổi lịch (trợ lý AI cũng đọc)</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="n-imp">Mức độ</Label>
            <select id="n-imp" name="importance" defaultValue={defaults.importance} className={selectClass}>
              <option value="normal">Bình thường — nhắc trước 3 ngày, 1 ngày</option>
              <option value="important">Quan trọng — thêm 3 giờ, banner ghim, báo admin</option>
              <option value="urgent">Khẩn</option>
            </select>
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="n-title">Tiêu đề</Label>
          <Input
            id="n-title"
            name="title"
            defaultValue={defaults.title}
            required
            maxLength={160}
            placeholder="VD: Chọn track chuyên sâu giai đoạn 2"
          />
          {err("title") && <p className="text-destructive text-xs">{err("title")}</p>}
        </div>
        <div className="space-y-1">
          <Label htmlFor="n-body">Nội dung</Label>
          <textarea
            id="n-body"
            name="body"
            defaultValue={defaults.body}
            required
            rows={4}
            maxLength={4000}
            className="border-input bg-background w-full rounded-lg border px-3 py-2 text-sm"
          />
          {err("body") && <p className="text-destructive text-xs">{err("body")}</p>}
        </div>
        <div className="space-y-1">
          <Label htmlFor="n-link">
            Link form đăng ký {kind === "registration" && <span className="text-brand-red">*</span>}
          </Label>
          <Input
            id="n-link"
            name="linkUrl"
            type="url"
            defaultValue={defaults.linkUrl}
            placeholder="https://forms.gle/…"
          />
          {err("linkUrl") && <p className="text-destructive text-xs">{err("linkUrl")}</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="n-start">Hiện từ</Label>
            <Input id="n-start" name="startsAt" type="datetime-local" defaultValue={defaults.startsAt} required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="n-end">{kind === "registration" ? "Hạn chót đăng ký" : "Ẩn sau"}</Label>
            <Input id="n-end" name="endsAt" type="datetime-local" defaultValue={defaults.endsAt} required />
            {err("endsAt") && <p className="text-destructive text-xs">{err("endsAt")}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="pinned" defaultChecked={defaults.pinned} className="accent-primary size-4" />{" "}
            Ghim lên đầu
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="push" defaultChecked={defaults.push} className="accent-primary size-4" /> Gửi
            thông báo đẩy & nhắc tự động
          </label>
        </div>
      </section>

      <section className="bg-card space-y-3 rounded-xl border p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Gửi cho ai</h2>
          <span className="bg-secondary text-primary flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium">
            <Users className="size-4" aria-hidden /> {size === null ? "…" : `${size} người`}
          </span>
        </div>
        <p className="text-muted-foreground text-xs">
          Không chọn gì = tất cả. Chọn nhiều nhóm thì phải khớp mọi nhóm đã chọn.
        </p>
        <Chips
          name="cohorts"
          title="Khóa"
          options={options.cohorts.map((c) => ({ value: c, label: c }))}
          checked={defaults.audience.cohorts}
        />
        <Chips
          name="levels"
          title="Level"
          options={options.levels.map((c) => ({ value: c, label: c }))}
          checked={defaults.audience.levels}
        />
        <Chips
          name="courseIds"
          title="Lớp"
          options={options.courses.map((c) => ({ value: c.id, label: c.code }))}
          checked={defaults.audience.courseIds}
        />
        <Chips
          name="roles"
          title="Vai trò"
          options={options.roles.map((r) => ({ value: r.key, label: r.label }))}
          checked={defaults.audience.roles}
        />
      </section>

      {state && !state.ok && <p className="text-destructive text-sm">{state.message}</p>}
      <Button type="submit" disabled={pending} className={cn("h-10")}>
        {pending && <Loader2 className="animate-spin" />} {defaults.id ? "Lưu thay đổi" : "Đăng bảng tin"}
      </Button>
    </form>
  );
}
