"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
};

const selectClass = "border-input bg-background h-8 w-full rounded-lg border px-2 text-sm";
const VISIBILITY_LABEL: Record<string, string> = {
  assigned: "Chỉ người được phân công và thành viên khoá học",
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
  people: { id: string; name: string; email: string }[];
}) {
  const { defaults, types, courses, locations, people } = props;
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

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Loại sự kiện" htmlFor="typeKey" error={err("typeKey")}>
          <select id="typeKey" name="typeKey" defaultValue={defaults.typeKey} className={selectClass}>
            {types.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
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

      <Field label="Tiêu đề" htmlFor="title" error={err("title")}>
        <Input id="title" name="title" defaultValue={defaults.title} required aria-invalid={!!err("title")} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bắt đầu (giờ Việt Nam)" htmlFor="startsAt" error={err("startsAt")}>
          <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={defaults.startsAt} required />
        </Field>
        <Field label="Kết thúc" htmlFor="endsAt" error={err("endsAt")}>
          <Input id="endsAt" name="endsAt" type="datetime-local" defaultValue={defaults.endsAt} required />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Phòng" htmlFor="locationId" error={err("locationId")}>
          <select id="locationId" name="locationId" defaultValue={defaults.locationId} className={selectClass}>
            <option value="">— Không có / online —</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} — {l.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Khoá học" htmlFor="courseId" error={err("courseId")}>
          <select id="courseId" name="courseId" defaultValue={defaults.courseId} className={selectClass}>
            <option value="">— Không gắn khoá —</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Link online (https)" htmlFor="onlineUrl" error={err("onlineUrl")}>
          <Input id="onlineUrl" name="onlineUrl" type="url" defaultValue={defaults.onlineUrl} placeholder="https://" />
        </Field>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Người phụ trách (coach · giảng viên · mentor — hiện trên lịch)</legend>
        {people.length === 0 ? (
          <p className="text-muted-foreground text-sm">Chưa có giảng viên, mentor hay lab coach nào.</p>
        ) : (
          <div className="grid max-h-48 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
            {people.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="assigneeIds"
                  value={p.id}
                  defaultChecked={defaults.assigneeIds.includes(p.id)}
                />
                <span>
                  {p.name} <span className="text-muted-foreground text-xs">{p.email}</span>
                </span>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <Field label="Mô tả" htmlFor="description" error={err("description")}>
        <textarea
          id="description"
          name="description"
          defaultValue={defaults.description}
          rows={3}
          className="border-input bg-background w-full rounded-lg border px-2.5 py-2 text-sm"
        />
      </Field>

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
