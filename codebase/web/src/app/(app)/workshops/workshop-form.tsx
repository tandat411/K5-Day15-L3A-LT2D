"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { AudienceAndPeople, DeliveryFields, FormSection } from "@/components/event-fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StaffPerson } from "@/lib/cohort-rules";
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
  cohorts: string[];
  levels: string[];
  capacity: string;
  registrationOpen: boolean;
  registrationDeadline: string;
  hasCover: boolean;
};

const textareaClass = "border-input bg-background w-full rounded-lg border px-2.5 py-2 text-sm";

// Workshops are usually online, open to one or more khoá (not a class), run by named coaches / mentors.
export function WorkshopForm(props: {
  defaults: WorkshopFormDefaults;
  locations: { id: string; code: string; name: string }[];
  people: StaffPerson[];
  cohortOptions: string[];
  levelOptions: string[];
}) {
  const { defaults: d } = props;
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

      <FormSection step={1} title="Nội dung" hint="Tiêu đề và tóm tắt hiện trên thẻ workshop và trên lịch.">
        <F label="Tiêu đề" id="title" error={err("title")}>
          <Input
            id="title"
            name="title"
            defaultValue={d.title}
            required
            placeholder="VD Workshop: Pitching cho demo"
            aria-invalid={!!err("title")}
          />
        </F>
        <F label="Tóm tắt (1–2 câu)" id="summary" error={err("summary")}>
          <Input
            id="summary"
            name="summary"
            defaultValue={d.summary}
            maxLength={300}
            placeholder="Học viên sẽ làm được gì sau buổi này?"
          />
        </F>
        <F label="Mô tả chi tiết (chuẩn bị gì, nội dung từng phần…)" id="description" error={err("description")}>
          <textarea
            id="description"
            name="description"
            rows={4}
            defaultValue={d.description}
            className={textareaClass}
          />
        </F>
        <F
          label={d.hasCover ? "Ảnh bìa mới (để trống = giữ ảnh cũ)" : "Ảnh bìa (tuỳ chọn)"}
          id="cover"
          error={err("cover")}
        >
          <Input id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp" />
          <p className="text-muted-foreground text-xs">JPG / PNG / WebP ≤ 5 MB, tỉ lệ 16:9 đẹp nhất.</p>
        </F>
      </FormSection>

      <FormSection step={2} title="Thời gian & hình thức" hint="Giờ Việt Nam. Workshop thường online.">
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Bắt đầu" id="startsAt" error={err("startsAt")}>
            <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={d.startsAt} required />
          </F>
          <F label="Kết thúc" id="endsAt" error={err("endsAt")}>
            <Input id="endsAt" name="endsAt" type="datetime-local" defaultValue={d.endsAt} required />
          </F>
        </div>
        <DeliveryFields
          locations={props.locations}
          locationId={d.locationId}
          onlineUrl={d.onlineUrl}
          errors={state?.fieldErrors}
        />
      </FormSection>

      <FormSection
        step={3}
        title="Dành cho ai & người phụ trách"
        hint="Chọn khoá được tham gia — chỉ học viên của khoá đó thấy và đăng ký được. Người phụ trách hiện trên lịch và nhận ca trong “Việc của tôi”."
      >
        <AudienceAndPeople
          showAudience
          cohortOptions={props.cohortOptions}
          levelOptions={props.levelOptions}
          cohorts={d.cohorts}
          levels={d.levels}
          people={props.people}
          assigneeIds={d.assigneeIds}
          peopleLabel="Coach / mentor phụ trách"
          errors={state?.fieldErrors}
        />
      </FormSection>

      <FormSection
        step={4}
        title="Đăng ký"
        hint="Hết chỗ thì người đăng ký sau vào hàng chờ, tự được lên khi có người huỷ."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <F label="Sức chứa (trống = không giới hạn)" id="capacity" error={err("capacity")}>
            <Input id="capacity" name="capacity" type="number" min={1} inputMode="numeric" defaultValue={d.capacity} />
          </F>
          <F label="Hạn đăng ký (tuỳ chọn)" id="registrationDeadline" error={err("registrationDeadline")}>
            <Input
              id="registrationDeadline"
              name="registrationDeadline"
              type="datetime-local"
              defaultValue={d.registrationDeadline}
            />
          </F>
          <label className="hover:bg-muted/60 flex cursor-pointer items-center gap-2 self-end rounded-lg border px-3 py-2 text-sm">
            <input
              type="checkbox"
              name="registrationOpen"
              defaultChecked={d.registrationOpen}
              className="accent-primary"
            />
            Đang mở đăng ký
          </label>
        </div>
        <details className="text-sm">
          <summary className="text-muted-foreground cursor-pointer">Nâng cao: ai được xem trang này</summary>
          <div className="mt-2 max-w-sm space-y-1">
            <Label htmlFor="visibility">Ai được xem</Label>
            <select
              id="visibility"
              name="visibility"
              defaultValue={d.visibility}
              className="border-input bg-background h-9 w-full rounded-lg border px-2 text-sm"
            >
              <option value="internal">Người đã đăng nhập của khoá được chọn (khuyên dùng)</option>
              <option value="public">Công khai cả khách chưa đăng nhập</option>
              <option value="assigned">Chỉ người phụ trách</option>
            </select>
          </div>
        </details>
      </FormSection>

      {state && !state.ok && (
        <Alert variant="destructive" aria-live="polite">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}
      <div className="bg-background/95 sticky bottom-20 flex gap-2 rounded-xl border p-3 backdrop-blur md:bottom-4">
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
