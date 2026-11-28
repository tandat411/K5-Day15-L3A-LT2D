"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { AudienceAndPeople, DeliveryFields, FormSection } from "@/components/event-fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isPerCohortType, type StaffPerson } from "@/lib/cohort-rules";
import { saveEvent, type SaveEventResult } from "./actions";

type Option = { id: string; code: string; name: string };
export type EventFormDefaults = {
  id?: string;
  typeKey: string;
  title: string;
  description: string;
  startsAt: string; // datetime-local, Vietnam time
  endsAt: string;
  courseId: string;
  locationId: string;
  onlineUrl: string;
  visibility: string;
  assigneeIds: string[];
  cohorts: string[];
  levels: string[];
  signupSlots?: number | null;
};

const selectClass = "border-input bg-background h-8 w-full rounded-lg border px-2 text-sm";
const VISIBILITY_LABEL: Record<string, string> = {
  assigned: "Chỉ người được phân công và học viên của lớp",
  internal: "Mọi người đã đăng nhập",
  public: "Công khai (cả khách)",
};

// Submitted with onSubmit + a transition (not <form action>) so React does not reset the fields
// when the server answers with a validation error.
export function EventForm(props: {
  defaults: EventFormDefaults;
  types: { key: string; label: string }[];
  courses: Option[];
  locations: Option[];
  people: StaffPerson[];
  cohortOptions: string[];
  levelOptions: string[];
}) {
  const { defaults, types, courses, locations, people } = props;
  const [typeKey, setTypeKey] = useState(defaults.typeKey);
  const perCohort = isPerCohortType(typeKey);
  const [state, setState] = useState<SaveEventResult | null>(null);
  const [pending, startTransition] = useTransition();
  const err = (field: string) => state?.fieldErrors?.[field];

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(async () => setState(await saveEvent(null, data)));
      }}
    >
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}

      <FormSection step={1} title="Loại & nội dung">
        <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
          <Field label="Loại sự kiện" htmlFor="typeKey" error={err("typeKey")}>
            <select
              id="typeKey"
              name="typeKey"
              value={typeKey}
              onChange={(e) => setTypeKey(e.target.value)}
              className={selectClass}
            >
              {types.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tiêu đề" htmlFor="title" error={err("title")}>
            <Input id="title" name="title" defaultValue={defaults.title} required aria-invalid={!!err("title")} />
          </Field>
        </div>
        <Field label="Mô tả" htmlFor="description" error={err("description")}>
          <textarea
            id="description"
            name="description"
            defaultValue={defaults.description}
            rows={3}
            className="border-input bg-background w-full rounded-lg border px-2.5 py-2 text-sm"
          />
        </Field>
      </FormSection>

      <FormSection
        step={2}
        title="Thời gian & hình thức"
        hint={perCohort ? "Giờ Việt Nam. Mentor duty, office hour thường online." : "Giờ Việt Nam."}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bắt đầu" htmlFor="startsAt" error={err("startsAt")}>
            <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={defaults.startsAt} required />
          </Field>
          <Field label="Kết thúc" htmlFor="endsAt" error={err("endsAt")}>
            <Input id="endsAt" name="endsAt" type="datetime-local" defaultValue={defaults.endsAt} required />
          </Field>
        </div>
        <DeliveryFields
          locations={locations}
          locationId={defaults.locationId}
          onlineUrl={defaults.onlineUrl}
          errors={state?.fieldErrors}
          defaultMode={perCohort ? "online" : "onsite"}
        />
      </FormSection>

      <FormSection
        step={3}
        title={perCohort ? "Dành cho khoá nào & ai phụ trách" : "Lớp & người phụ trách"}
        hint={
          perCohort
            ? "Theo khoá, không theo lớp. Người phụ trách nhận ca trong “Việc của tôi”."
            : "Học viên của lớp thấy buổi này. Người phụ trách hiện trên lịch."
        }
      >
        {!perCohort && (
          <Field label="Lớp" htmlFor="courseId" error={err("courseId")}>
            <select id="courseId" name="courseId" defaultValue={defaults.courseId} className={selectClass}>
              <option value="">— Không gắn lớp —</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <AudienceAndPeople
          key={perCohort ? "cohort" : "class"}
          showAudience={perCohort}
          cohortOptions={props.cohortOptions}
          levelOptions={props.levelOptions}
          cohorts={defaults.cohorts}
          levels={defaults.levels}
          people={people}
          assigneeIds={defaults.assigneeIds}
          peopleLabel={perCohort ? "Coach / lab coach / mentor phụ trách" : "Coach / giảng viên phụ trách"}
          errors={state?.fieldErrors}
        />
        {typeKey !== "class" && (
          <Field label="Mở đăng ký ca (số người cần)" htmlFor="signupSlots" error={err("signupSlots")}>
            <Input
              id="signupSlots"
              name="signupSlots"
              type="number"
              min={1}
              max={50}
              inputMode="numeric"
              defaultValue={defaults.signupSlots ?? ""}
              placeholder="Để trống = admin tự giao"
              className="max-w-xs"
            />
            <p className="text-muted-foreground text-xs">
              Điền số người để coach, lab coach, mentor (của khoá đã chọn) tự đăng ký ca trong “Việc của tôi”.
            </p>
          </Field>
        )}
        <details className="text-sm">
          <summary className="text-muted-foreground cursor-pointer">Nâng cao: ai được xem</summary>
          <div className="mt-2 max-w-md">
            <Field label="Ai được xem" htmlFor="visibility" error={err("visibility")}>
              <select id="visibility" name="visibility" defaultValue={defaults.visibility} className={selectClass}>
                {Object.entries(VISIBILITY_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </details>
      </FormSection>

      {state && !state.ok && (
        <Alert variant="destructive" aria-live="polite">
          <AlertDescription className="space-y-2">
            <p>{state.message}</p>
            {state.conflicts && (
              <>
                <ul className="list-disc pl-5">
                  {state.conflicts.map((c, i) => (
                    <li key={i}>
                      {c.title} — {c.when} ({c.reason})
                    </li>
                  ))}
                </ul>
                <label className="text-foreground flex items-center gap-2">
                  <input type="checkbox" name="confirmConflicts" /> Vẫn lưu dù trùng lịch
                </label>
              </>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} {defaults.id ? "Lưu thay đổi" : "Tạo sự kiện"}
        </Button>
        <Link
          href={defaults.id ? `/calendar/events/${defaults.id}` : "/calendar"}
          className={buttonVariants({ variant: "ghost" })}
        >
          Huỷ
        </Link>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
