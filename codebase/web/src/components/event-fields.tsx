"use client";

// Form parts shared by the workshop form and the calendar event form (mentor duty, office hour…):
// how it happens (online / room / both), who it is for (khoá, level) and who is in charge.
import { useState } from "react";
import { Check, MapPin, Plus, Search, Shuffle, Video, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { matchesCohorts, normalizeCode, TEAM_GROUPS, type StaffPerson } from "@/lib/cohort-rules";
import { cn } from "@/lib/utils";

const selectClass = "border-input bg-background h-9 w-full rounded-lg border px-2 text-sm";
type Errors = Record<string, string | undefined>;

function Err({ msg }: { msg?: string }) {
  return msg ? <p className="text-destructive text-xs">{msg}</p> : null;
}

// ---------------------------------------------------------------------------------------------------
type Mode = "online" | "onsite" | "hybrid";
const MODES: { key: Mode; label: string; icon: typeof Video }[] = [
  { key: "online", label: "Online", icon: Video },
  { key: "onsite", label: "Tại phòng", icon: MapPin },
  { key: "hybrid", label: "Kết hợp", icon: Shuffle },
];

export function DeliveryFields(props: {
  locations: { id: string; code: string; name: string }[];
  locationId: string;
  onlineUrl: string;
  errors?: Errors;
  defaultMode?: Mode;
}) {
  const initial: Mode =
    props.locationId && props.onlineUrl
      ? "hybrid"
      : props.locationId
        ? "onsite"
        : props.onlineUrl
          ? "online"
          : (props.defaultMode ?? "online");
  const [mode, setMode] = useState<Mode>(initial);
  const e = props.errors ?? {};
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Hình thức" className="bg-muted inline-flex rounded-lg p-1">
        {MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            role="radio"
            aria-checked={mode === m.key}
            onClick={() => setMode(m.key)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              mode === m.key ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <m.icon className="size-4" aria-hidden /> {m.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {mode !== "onsite" && (
          <div className="space-y-1 sm:col-span-1">
            <Label htmlFor="onlineUrl">Link online (Meet, Zoom, Teams…)</Label>
            <Input
              id="onlineUrl"
              name="onlineUrl"
              type="url"
              defaultValue={props.onlineUrl}
              placeholder="https://meet.google.com/…"
              aria-invalid={!!e.onlineUrl}
            />
            {e.onlineUrl ? (
              <Err msg={e.onlineUrl} />
            ) : (
              <p className="text-muted-foreground text-xs">Chưa có link thì để trống, thêm sau.</p>
            )}
          </div>
        )}
        {mode !== "online" && (
          <div className="space-y-1">
            <Label htmlFor="locationId">Phòng</Label>
            <select id="locationId" name="locationId" defaultValue={props.locationId} className={selectClass}>
              <option value="">— Chọn phòng —</option>
              {props.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} — {l.name}
                </option>
              ))}
            </select>
            <Err msg={e.locationId} />
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------
function Chips(props: {
  label: string;
  all: string;
  options: string[];
  chosen: string[];
  onToggle: (code: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={props.label}>
      <button
        type="button"
        aria-pressed={props.chosen.length === 0}
        onClick={props.onClear}
        className={cn(
          "rounded-full border px-3 py-1 text-sm",
          props.chosen.length === 0 ? "border-primary bg-secondary text-primary font-medium" : "hover:bg-muted",
        )}
      >
        {props.all}
      </button>
      {props.options.map((c) => {
        const on = props.chosen.includes(c);
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => props.onToggle(c)}
            className={cn(
              "flex items-center gap-1 rounded-full border px-3 py-1 text-sm",
              on ? "border-primary bg-primary text-primary-foreground font-medium" : "hover:bg-muted",
            )}
          >
            {on && <Check className="size-3.5" aria-hidden />} {c}
          </button>
        );
      })}
    </div>
  );
}

// Khoá / level chips + the people picker (people of the chosen khoá first).
export function AudienceAndPeople(props: {
  cohortOptions: string[];
  levelOptions: string[];
  cohorts: string[];
  levels: string[];
  showAudience: boolean; // false for class / teaching (they go by lớp)
  people: StaffPerson[];
  assigneeIds: string[];
  peopleLabel: string;
  errors?: Errors;
}) {
  const [cohorts, setCohorts] = useState(props.cohorts);
  const [levels, setLevels] = useState(props.levels);
  const [extra, setExtra] = useState<string[]>([]);
  const [newCohort, setNewCohort] = useState("");
  const [selected, setSelected] = useState<string[]>(props.assigneeIds);
  const [query, setQuery] = useState("");
  const [onlyMatching, setOnlyMatching] = useState(true);
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const cohortList = [...new Set([...props.cohortOptions, ...extra, ...cohorts])];
  const audienceCohorts = props.showAudience ? cohorts : [];

  // Cheap enough to compute every render (a few hundred people at most).
  const groups = (() => {
    const q = query.trim().toLowerCase();
    const visible = props.people.filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)) &&
        (!onlyMatching || selected.includes(p.id) || matchesCohorts(p, audienceCohorts)),
    );
    return TEAM_GROUPS.map((g) => ({
      ...g,
      people: visible.filter((p) => TEAM_GROUPS.find((t) => p.roles.includes(t.key))?.key === g.key),
    })).filter((g) => g.people.length);
  })();

  const byId = new Map(props.people.map((p) => [p.id, p]));
  const e = props.errors ?? {};

  return (
    <div className="space-y-5">
      {props.showAudience && (
        <div className="space-y-3">
          {cohorts.map((c) => (
            <input key={c} type="hidden" name="cohorts" value={c} />
          ))}
          {levels.map((l) => (
            <input key={l} type="hidden" name="levels" value={l} />
          ))}
          <div className="space-y-1.5">
            <Label>Khoá được tham gia</Label>
            <Chips
              label="Khoá"
              all="Mọi khoá"
              options={cohortList}
              chosen={cohorts}
              onToggle={(c) => setCohorts((l) => toggle(l, c))}
              onClear={() => setCohorts([])}
            />
            <div className="flex max-w-xs gap-2 pt-1">
              <Input
                aria-label="Thêm khoá chưa có trong danh sách"
                value={newCohort}
                onChange={(ev) => setNewCohort(ev.target.value)}
                placeholder="Khoá mới, VD K6"
                className="h-8"
              />
              <button
                type="button"
                className="hover:bg-muted flex items-center gap-1 rounded-lg border px-2 text-sm"
                onClick={() => {
                  const c = normalizeCode(newCohort);
                  if (!c) return;
                  setExtra((x) => [...new Set([...x, c])]);
                  setCohorts((l) => [...new Set([...l, c])]);
                  setNewCohort("");
                }}
              >
                <Plus className="size-3.5" aria-hidden /> Thêm
              </button>
            </div>
            <Err msg={e.cohorts} />
          </div>
          {props.levelOptions.length > 0 && (
            <div className="space-y-1.5">
              <Label>Level (chỉ áp dụng cho học viên)</Label>
              <Chips
                label="Level"
                all="Mọi level"
                options={props.levelOptions}
                chosen={levels}
                onToggle={(l) => setLevels((x) => toggle(x, l))}
                onClear={() => setLevels([])}
              />
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        {selected.map((id) => (
          <input key={id} type="hidden" name="assigneeIds" value={id} />
        ))}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <Label>{props.peopleLabel}</Label>
          {audienceCohorts.length > 0 && (
            <label className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={onlyMatching}
                onChange={(ev) => setOnlyMatching(ev.target.checked)}
                className="accent-primary"
              />
              Chỉ người làm với khoá {audienceCohorts.join(", ")}
            </label>
          )}
        </div>
        {selected.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selected.map((id) => (
              <span
                key={id}
                className="bg-secondary text-primary flex items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5 text-xs font-medium"
              >
                {byId.get(id)?.name ?? "?"}
                <button
                  type="button"
                  aria-label={`Bỏ ${byId.get(id)?.name ?? ""}`}
                  onClick={() => setSelected((s) => s.filter((x) => x !== id))}
                  className="hover:bg-primary/10 rounded-full p-0.5"
                >
                  <X className="size-3" aria-hidden />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="relative">
          <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" aria-hidden />
          <Input
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
            placeholder="Tìm theo tên hoặc email"
            className="pl-8"
            aria-label="Tìm người phụ trách"
          />
        </div>
        <div className="max-h-64 space-y-3 overflow-y-auto rounded-lg border p-2">
          {groups.length === 0 && (
            <p className="text-muted-foreground p-2 text-sm">
              Không có ai khớp.{" "}
              {onlyMatching && audienceCohorts.length > 0 && "Bỏ chọn “Chỉ người làm với khoá…” để xem tất cả."}
            </p>
          )}
          {groups.map((g) => (
            <div key={g.key}>
              <p className="text-muted-foreground px-1 pb-1 text-[0.7rem] font-semibold tracking-wide uppercase">
                {g.label} · {g.people.length}
              </p>
              <ul className="grid gap-1 sm:grid-cols-2">
                {g.people.map((p) => {
                  const on = selected.includes(p.id);
                  return (
                    <li key={p.id}>
                      <label
                        className={cn(
                          "flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm",
                          on ? "bg-secondary" : "hover:bg-muted",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => setSelected((s) => toggle(s, p.id))}
                          className="accent-primary mt-0.5"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{p.name}</span>
                          <span className="text-muted-foreground block truncate text-xs">
                            {p.cohorts.length ? `Khoá ${p.cohorts.join(", ")}` : p.email}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <Err msg={e.assigneeIds} />
      </div>
    </div>
  );
}

// Section wrapper used by both forms: numbered heading + hint.
export function FormSection(props: { step: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="bg-card space-y-4 rounded-xl border p-5">
      <div className="flex items-start gap-3">
        <span className="bg-primary text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold">
          {props.step}
        </span>
        <div>
          <h2 className="font-semibold">{props.title}</h2>
          {props.hint && <p className="text-muted-foreground text-xs">{props.hint}</p>}
        </div>
      </div>
      {props.children}
    </section>
  );
}
