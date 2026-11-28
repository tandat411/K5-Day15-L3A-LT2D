"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { matchPeople, normTime, ROW_TYPE_LABEL, ROW_TYPES, type DraftRow, type RowType } from "@/lib/image-import";
import { cn } from "@/lib/utils";
import { createImportsFromImage, type DraftImports } from "../actions";

const selectClass = "border-input bg-background h-8 w-full rounded-lg border px-2 text-sm";
const TYPE_TONE: Record<RowType, string> = {
  class: "border-l-[#35426E]",
  office_hour: "border-l-[#8A6116]",
  workshop: "border-l-[#C4232A]",
  mentor_duty: "border-l-[#6B4A8A]",
};
const DATE = /^\d{2}\/\d{2}\/\d{4}$/;
const TIME = /^\d{2}:\d{2}$/;

// What the import will complain about, shown before creating the drafts.
function problems(r: DraftRow, ctx: { defaultCourse: string; matched: number }): string[] {
  const out: string[] = [];
  if (!r.title && r.type === "class") out.push("thiếu tiêu đề");
  if (!DATE.test(r.date)) out.push("ngày DD/MM/YYYY");
  if (!TIME.test(r.start) || !TIME.test(r.end)) out.push("giờ HH:MM");
  else if (r.end <= r.start) out.push("giờ kết thúc phải sau bắt đầu");
  if (r.type === "class" && !r.course && !ctx.defaultCourse) out.push("chọn lớp");
  if (r.type === "mentor_duty" && ctx.matched === 0) out.push("mentor duty cần người phụ trách có tài khoản");
  return out;
}

export function ImageTableEditor(props: {
  draftId: string;
  initialRows: DraftRow[];
  columns: string[];
  notes: string | null;
  imageUrl: string | null;
  cohortOptions: string[];
  courses: { code: string; name: string }[];
  directory: { name: string; email: string }[];
  made: { id: string; label: string; status: string; count: number }[];
}) {
  const [rows, setRows] = useState<DraftRow[]>(props.initialRows);
  const [cohorts, setCohorts] = useState<string[]>([]);
  const [defaultCourse, setDefaultCourse] = useState("");
  const [created, setCreated] = useState<DraftImports["imports"] | null>(null);
  const [pending, startTransition] = useTransition();
  const [zoom, setZoom] = useState(false); // image full width above the table

  const set = (id: string, patch: Partial<DraftRow>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const counts = ROW_TYPES.map((t) => [t, rows.filter((r) => r.type === t).length] as const).filter(([, n]) => n);
  const hasClass = rows.some((r) => r.type === "class");
  const hasShared = rows.some((r) => r.type !== "class");
  const issues = rows.map((r) =>
    problems(r, { defaultCourse, matched: matchPeople(r.people, props.directory).emails.length }),
  );
  const bad = issues.filter((i) => i.length).length;

  return (
    <div className={cn("grid gap-4", !zoom && "lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]")}>
      {/* Original image: side by side on desktop, folded on phones */}
      <aside className={cn("space-y-3", !zoom && "lg:sticky lg:top-20 lg:h-fit")}>
        {props.imageUrl ? (
          <details className="bg-card rounded-xl border p-2 lg:open:block" open>
            <summary className="flex cursor-pointer items-center gap-1.5 px-1 py-1 text-sm font-medium lg:hidden">
              <ImageIcon className="size-4" aria-hidden /> Ảnh gốc
            </summary>
            <a href={props.imageUrl} target="_blank" rel="noopener noreferrer" title="Mở ảnh cỡ lớn">
              {/* eslint-disable-next-line @next/next/no-img-element -- private /api/files image */}
              <img src={props.imageUrl} alt="Ảnh lịch đã tải lên" className="w-full rounded-lg" />
            </a>
            <div className="flex items-center justify-between gap-2 px-1 pt-1">
              <p className="text-muted-foreground text-xs">Bấm ảnh để mở ở tab mới.</p>
              <button
                type="button"
                onClick={() => setZoom((z) => !z)}
                className="text-primary hidden text-xs font-medium underline lg:inline"
              >
                {zoom ? "Thu nhỏ ảnh" : "Phóng to ảnh"}
              </button>
            </div>
          </details>
        ) : (
          <p className="text-muted-foreground rounded-xl border border-dashed p-4 text-sm">Không còn ảnh gốc.</p>
        )}
        {props.notes && (
          <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
            <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              <b>AI ghi chú:</b> {props.notes}
            </span>
          </p>
        )}
        {props.columns.length > 0 && (
          <p className="text-muted-foreground text-xs">Cột trong ảnh: {props.columns.join(" · ")}</p>
        )}
      </aside>

      <div className="min-w-0 space-y-4">
        {(props.made.length > 0 || created) && (
          <section className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-emerald-900">
              <Check className="size-4" aria-hidden /> Bản nháp nhập đã tạo — mở để xem trước và bấm Nhập
            </p>
            <ul className="flex flex-wrap gap-2">
              {[
                ...(created ?? []).map((c) => ({ ...c, status: "Mới tạo" })),
                // after the page refreshes, the server list contains the same drafts: show each once
                ...props.made.filter((m) => !created?.some((c) => c.id === m.id)),
              ].map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/admin/import/${m.id}`}
                    className="bg-card flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium hover:underline"
                  >
                    {m.label} · {m.count} dòng · {m.status} <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Settings that apply to the whole image */}
        <section className="bg-card grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Khoá áp dụng (office hour, workshop, mentor duty)</Label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCohorts([])}
                aria-pressed={!cohorts.length}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm",
                  !cohorts.length ? "border-primary bg-secondary text-primary font-medium" : "hover:bg-muted",
                )}
              >
                Mọi khoá
              </button>
              {props.cohortOptions.map((c) => {
                const on = cohorts.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setCohorts((l) => (on ? l.filter((x) => x !== c) : [...l, c]))}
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
            {!hasShared && <p className="text-muted-foreground text-xs">Ảnh này không có dòng loại đó.</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="default-course">Lớp cho dòng “Lớp học” chưa ghi lớp</Label>
            <select
              id="default-course"
              value={defaultCourse}
              onChange={(e) => setDefaultCourse(e.target.value)}
              className={selectClass}
              disabled={!hasClass}
            >
              <option value="">— Chọn lớp —</option>
              {props.courses.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">
            <b>{rows.length} dòng</b>
            {counts.map(([t, n]) => (
              <span key={t} className="text-muted-foreground">
                {" "}
                · {ROW_TYPE_LABEL[t]} {n}
              </span>
            ))}
            {bad > 0 && <span className="text-brand-red font-medium"> · {bad} dòng cần sửa</span>}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setRows((rs) => [
                ...rs,
                {
                  id: `n${Date.now()}`,
                  type: "class",
                  title: "",
                  date: "",
                  start: "",
                  end: "",
                  people: [],
                  room: "",
                  link: "",
                  course: "",
                  note: "",
                },
              ])
            }
          >
            <Plus /> Thêm dòng
          </Button>
        </div>

        <ol className="space-y-3">
          {rows.map((r, i) => {
            const m = matchPeople(r.people, props.directory);
            const rowIssues = issues[i];
            const p = `row-${r.id}`;
            return (
              <li
                key={r.id}
                className={cn(
                  "bg-card space-y-3 rounded-xl border border-l-4 p-3",
                  TYPE_TONE[r.type],
                  rowIssues.length && "ring-1 ring-red-200",
                )}
              >
                <div className="grid gap-2 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-end">
                  <div className="space-y-1">
                    <Label htmlFor={`${p}-type`} className="text-xs">
                      {i + 1}. Loại
                    </Label>
                    <select
                      id={`${p}-type`}
                      value={r.type}
                      onChange={(e) => set(r.id, { type: e.target.value as RowType })}
                      className={selectClass}
                    >
                      {ROW_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {ROW_TYPE_LABEL[t]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${p}-title`} className="text-xs">
                      Tiêu đề
                    </Label>
                    <Input id={`${p}-title`} value={r.title} onChange={(e) => set(r.id, { title: e.target.value })} />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Xoá dòng ${i + 1}`}
                    onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                  >
                    <Trash2 />
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-[8rem_6rem_6rem_minmax(0,1fr)]">
                  <Field id={`${p}-date`} label="Ngày" bad={!DATE.test(r.date)}>
                    <Input
                      id={`${p}-date`}
                      value={r.date}
                      placeholder="DD/MM/YYYY"
                      inputMode="numeric"
                      onChange={(e) => set(r.id, { date: e.target.value.trim() })}
                    />
                  </Field>
                  <Field id={`${p}-start`} label="Bắt đầu" bad={!TIME.test(r.start)}>
                    <Input
                      id={`${p}-start`}
                      value={r.start}
                      placeholder="19:00"
                      inputMode="numeric"
                      maxLength={5}
                      onChange={(e) => set(r.id, { start: e.target.value })}
                      onBlur={(e) => set(r.id, { start: normTime(e.target.value) || e.target.value })}
                    />
                  </Field>
                  <Field id={`${p}-end`} label="Kết thúc" bad={!TIME.test(r.end)}>
                    <Input
                      id={`${p}-end`}
                      value={r.end}
                      placeholder="20:00"
                      inputMode="numeric"
                      maxLength={5}
                      onChange={(e) => set(r.id, { end: e.target.value })}
                      onBlur={(e) => set(r.id, { end: normTime(e.target.value) || e.target.value })}
                    />
                  </Field>
                  <div className="col-span-3 space-y-1 sm:col-span-1">
                    <Label htmlFor={`${p}-people`} className="text-xs">
                      Người phụ trách (cách nhau bởi dấu phẩy)
                    </Label>
                    <Input
                      id={`${p}-people`}
                      value={r.people.join(", ")}
                      onChange={(e) =>
                        set(r.id, {
                          people: e.target.value
                            .split(",")
                            .map((x) => x.trimStart())
                            .slice(0, 6),
                        })
                      }
                    />
                    {r.people.some((x) => x.trim()) && (
                      <p className="flex flex-wrap gap-x-2 text-[11px]">
                        {r.people
                          .filter((x) => x.trim())
                          .map((x) => {
                            const ok = !m.unmatched.includes(x);
                            return (
                              <span
                                key={x}
                                className={cn("flex items-center gap-0.5", ok ? "text-emerald-700" : "text-amber-700")}
                              >
                                {ok ? <UserCheck className="size-3" /> : <UserX className="size-3" />}
                                {x.trim()}
                                {ok ? "" : " (chưa có tài khoản — ghi vào mô tả)"}
                              </span>
                            );
                          })}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-[6rem_minmax(0,1fr)_7rem_minmax(0,1fr)]">
                  <Field id={`${p}-room`} label="Phòng">
                    <Input id={`${p}-room`} value={r.room} onChange={(e) => set(r.id, { room: e.target.value })} />
                  </Field>
                  <Field id={`${p}-link`} label="Link online">
                    <Input
                      id={`${p}-link`}
                      value={r.link}
                      placeholder="https://"
                      onChange={(e) => set(r.id, { link: e.target.value.trim() })}
                    />
                  </Field>
                  {r.type === "class" ? (
                    <Field id={`${p}-course`} label="Lớp">
                      <Input
                        id={`${p}-course`}
                        value={r.course}
                        placeholder={defaultCourse || "VD L3A"}
                        onChange={(e) => set(r.id, { course: e.target.value })}
                      />
                    </Field>
                  ) : (
                    <div />
                  )}
                  <Field id={`${p}-note`} label="Ghi chú">
                    <Input id={`${p}-note`} value={r.note} onChange={(e) => set(r.id, { note: e.target.value })} />
                  </Field>
                </div>
                {rowIssues.length > 0 && (
                  <p className="text-brand-red flex items-center gap-1 text-xs">
                    <AlertTriangle className="size-3.5" aria-hidden /> Cần sửa: {rowIssues.join(" · ")}
                  </p>
                )}
              </li>
            );
          })}
        </ol>

        <div className="bg-background/95 sticky bottom-20 flex flex-wrap items-center gap-3 rounded-xl border p-3 backdrop-blur md:bottom-4">
          <Button
            disabled={pending || rows.length === 0}
            onClick={() =>
              startTransition(async () => {
                const r = await createImportsFromImage({
                  draftId: props.draftId,
                  rows: rows.map((x) => ({ ...x, people: x.people.map((p) => p.trim()).filter(Boolean) })),
                  cohorts,
                  defaultCourse,
                });
                if (r.ok) {
                  setCreated(r.imports);
                  toast.success(r.message);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                } else toast.error(r.message);
              })
            }
          >
            {pending && <Loader2 className="animate-spin" />} Tạo bản nháp nhập ({rows.length} dòng)
          </Button>
          <p className="text-muted-foreground text-xs">
            {bad
              ? `${bad} dòng còn thiếu sẽ báo lỗi ở bước Xem trước — có thể sửa sau.`
              : "Chưa có gì được thêm vào lịch."}
          </p>
        </div>
      </div>
    </div>
  );
}

function Field(props: { id: string; label: string; bad?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1", props.bad && "[&_input]:border-red-300")}>
      <Label htmlFor={props.id} className="text-xs">
        {props.label}
      </Label>
      {props.children}
    </div>
  );
}
