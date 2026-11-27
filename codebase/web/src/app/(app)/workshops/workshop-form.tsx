"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveWorkshop, type WorkshopResult } from "./actions";

export type WorkshopFormDefaults = {
  id?: string;
  title: string;
  summary: string;
  description: string;
  startsAt: string;
  endsAt: string;
  locationId: string;
  onlineUrl: string;
  visibility: string;
  assigneeIds: string[];
  capacity: string;
  registrationOpen: boolean;
  registrationDeadline: string;
  hasCover: boolean;
};

const selectClass = "border-input bg-background h-8 w-full rounded-lg border px-2 text-sm";

export function WorkshopForm(props: {
  defaults: WorkshopFormDefaults;
  locations: { id: string; code: string; name: string }[];
  people: { id: string; name: string; email: string }[];
}) {
  const { defaults: d, locations, people } = props;
  const [state, setState] = useState<WorkshopResult | null>(null);
  const [pending, startTransition] = useTransition();
  const err = (f: string) => state?.fieldErrors?.[f];

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(async () => setState(await saveWorkshop(null, data)));
      }}
    >
      {d.id && <input type="hidden" name="id" value={d.id} />}
      <F label="Tiêu đề" id="title" error={err("title")}>
        <Input id="title" name="title" defaultValue={d.title} required />
      </F>
      <F label="Tóm tắt (1–2 câu, hiện ở danh sách)" id="summary" error={err("summary")}>
        <Input id="summary" name="summary" defaultValue={d.summary} maxLength={300} />
      </F>
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Bắt đầu (giờ Việt Nam)" id="startsAt" error={err("startsAt")}>
          <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={d.startsAt} required />
        </F>
        <F label="Kết thúc" id="endsAt" error={err("endsAt")}>
          <Input id="endsAt" name="endsAt" type="datetime-local" defaultValue={d.endsAt} required />
        </F>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <F label="Phòng" id="locationId" error={err("locationId")}>
          <select id="locationId" name="locationId" defaultValue={d.locationId} className={selectClass}>
            <option value="">— Không có / online —</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} — {l.name}
              </option>
            ))}
          </select>
        </F>
        <F label="Link online (https)" id="onlineUrl" error={err("onlineUrl")}>
          <Input id="onlineUrl" name="onlineUrl" type="url" defaultValue={d.onlineUrl} placeholder="https://" />
        </F>
        <F label="Ai được xem" id="visibility" error={err("visibility")}>
          <select id="visibility" name="visibility" defaultValue={d.visibility} className={selectClass}>
            <option value="public">Công khai</option>
            <option value="internal">Mọi người đã đăng nhập</option>
            <option value="assigned">Chỉ người được phân công</option>
          </select>
        </F>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <F label="Sức chứa (để trống = không giới hạn)" id="capacity" error={err("capacity")}>
          <Input id="capacity" name="capacity" type="number" min={1} defaultValue={d.capacity} />
        </F>
        <F label="Hạn đăng ký (tuỳ chọn)" id="registrationDeadline" error={err("registrationDeadline")}>
          <Input
            id="registrationDeadline"
            name="registrationDeadline"
            type="datetime-local"
            defaultValue={d.registrationDeadline}
          />
        </F>
        <label className="flex items-center gap-2 pt-6 text-sm">
          <input type="checkbox" name="registrationOpen" defaultChecked={d.registrationOpen} /> Mở đăng ký
        </label>
      </div>
      <F
        label={
          d.hasCover ? "Ảnh cover mới (để trống = giữ ảnh cũ) · JPG/PNG/WebP ≤ 5 MB" : "Ảnh cover · JPG/PNG/WebP ≤ 5 MB"
        }
        id="cover"
        error={err("cover")}
      >
        <Input id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp" />
      </F>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Mentor phụ trách (hiện trên lịch và trang workshop)</legend>
        <div className="grid max-h-40 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="assigneeIds" value={p.id} defaultChecked={d.assigneeIds.includes(p.id)} />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      <F label="Mô tả" id="description" error={err("description")}>
        <textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={d.description}
          className="border-input bg-background w-full rounded-lg border px-2.5 py-2 text-sm"
        />
      </F>
      {state && !state.ok && (
        <Alert variant="destructive" aria-live="polite">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} {d.id ? "Lưu thay đổi" : "Tạo workshop"}
        </Button>
        <Link href={d.id ? `/workshops/${d.id}` : "/workshops"} className={buttonVariants({ variant: "ghost" })}>
          Huỷ
        </Link>
      </div>
    </form>
  );
}

function F({ label, id, error, children }: { label: string; id: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
