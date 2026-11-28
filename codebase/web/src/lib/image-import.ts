// "Đọc ảnh lịch": a photo / poster / screenshot of a schedule → a table the admin checks and fixes next to
// the image → import drafts (one per event type) for the normal preview / import flow.
// Pure (prompt, reading the model's JSON, clean-up, CSV building) — unit-tested in image-import.test.ts.
// The model only copies what it sees; code fills what the image cannot say reliably (year, types it
// could not tell, people → accounts). Account import is not offered here (no personal data to the model).
import Papa from "papaparse";
import { TEMPLATE_HEADER, type CsvTemplate, type Field } from "@/lib/csv-import";

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_MAX_ROWS = 300;

export const ROW_TYPES = ["class", "office_hour", "workshop", "mentor_duty"] as const;
export type RowType = (typeof ROW_TYPES)[number];
export const ROW_TYPE_LABEL: Record<RowType, string> = {
  class: "Lớp học",
  office_hour: "Office hour",
  workshop: "Workshop",
  mentor_duty: "Mentor duty",
};
export const TEMPLATE_OF: Record<RowType, CsvTemplate> = {
  class: "class_schedule",
  office_hour: "office_hour",
  workshop: "workshop",
  mentor_duty: "mentor_duty",
};

export type DraftRow = {
  id: string;
  type: RowType;
  title: string;
  date: string; // DD/MM/YYYY ("" when unknown)
  start: string; // HH:MM
  end: string;
  people: string[];
  room: string;
  link: string;
  course: string;
  note: string;
};

// ----------------------------------------------------------------------------------------- prompt
export function imagePrompt(todayKey: string): { system: string; user: string } {
  const system = [
    "Bạn đọc ảnh chụp / ảnh màn hình một LỊCH (thời khoá biểu, lịch office hour, lịch workshop, poster…) và chép",
    "CHÍNH XÁC những gì nhìn thấy thành bảng. Không bịa: không thấy thì để chuỗi rỗng.",
    "- Mỗi buổi / sự kiện là MỘT dòng. Lịch dạng lưới (cột = ngày, ô = buổi): mỗi ô có nội dung là 1 dòng, ngày lấy",
    "  từ tiêu đề cột / hàng. Một tiêu đề bị xuống dòng trong ảnh thì gộp lại; không thêm dấu '...'.",
    "- date: đúng như ảnh, dạng DD/MM hoặc DD/MM/YYYY. Chỉ ghi năm khi năm được VIẾT trong ảnh; không tự suy năm.",
    "- year_visible: true nếu trong ảnh có viết năm (VD 2026), false nếu không.",
    "- start / end: HH:MM 24 giờ ('19h-20h30' → 19:00 và 20:30; '7:30 PM' → 19:30). Chỉ có 1 giờ thì end = ''.",
    "- type: class (buổi học, LAB, LEC, nhóm, lớp), office_hour, workshop, mentor_duty — theo chữ trong ảnh.",
    "- people: tên người phụ trách / diễn giả / mentor / coach đúng như ảnh (giữ dấu tiếng Việt), có thể nhiều người.",
    "- room: mã phòng nếu có (VD H201). link: link https nếu có. course: mã lớp nếu có (VD L3A).",
    "- note: thông tin khác trong ô (VD 'nghỉ', 'online', 'dời lịch').",
    "- columns: tiêu đề các cột như trong ảnh.",
    'Trả lời đúng JSON: {"year_visible":false,"columns":[...],"rows":[{"type":"","title":"","date":"","start":"","end":"","people":[],"room":"","link":"","course":"","note":""}],"notes":"điểm chưa rõ trong ảnh, tiếng Việt"}',
  ].join("\n");
  // No "today" in the prompt: the model would copy its year into dates that have none. Code fills the year.
  void todayKey;
  return { system, user: "Đọc ảnh lịch đính kèm." };
}

// ----------------------------------------------------------------------------------------- clean-up
export const fold = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// "19h", "19h30", "19:30", "7:30 PM", "7pm" → "19:00" / "19:30"; anything else → "".
export function normTime(v: string): string {
  const t = fold(v).replace(/\s+/g, "");
  const m = /^(\d{1,2})(?:[:h.](\d{2}))?h?(am|pm)?$/.exec(t);
  if (!m) return "";
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (m[3] === "pm" && h < 12) h += 12;
  if (m[3] === "am" && h === 12) h = 0;
  if (h > 23 || min > 59) return "";
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

// "23/02", "23/2", "T2 23/02", "23/02/2027", "2027-02-23" → "23/02/YYYY". Without a year: this year, or next
// year when that date is more than 30 days ago (a February schedule read in November is next February).
export function completeDate(v: string, todayKey: string): string {
  const t = v.trim();
  let d: number, mo: number, y: number | null;
  let m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (m) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else {
    m = /(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/.exec(t);
    if (!m) return "";
    d = Number(m[1]);
    mo = Number(m[2]);
    y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : null;
  }
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
  const today = new Date(`${todayKey}T00:00:00Z`);
  if (y === null) {
    y = today.getUTCFullYear();
    if (Date.UTC(y, mo - 1, d) < today.getTime() - 30 * 86_400_000) y += 1;
  }
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCMonth() !== mo - 1) return "";
  return `${String(d).padStart(2, "0")}/${String(mo).padStart(2, "0")}/${y}`;
}

// The model's type, or a guess from the title when it gave none / something else.
export function inferType(given: unknown, title: string): RowType {
  if (typeof given === "string" && (ROW_TYPES as readonly string[]).includes(given)) return given as RowType;
  const t = fold(title);
  if (/office ?hour|hoi dap/.test(t)) return "office_hour";
  if (/workshop|hoi thao|seminar/.test(t)) return "workshop";
  if (/mentor|duty|\btruc\b/.test(t)) return "mentor_duty";
  return "class";
}

export type ImageTable =
  { ok: true; rows: DraftRow[]; columns: string[]; notes: string } | { ok: false; message: string };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function readImageTable(text: string, todayKey: string): ImageTable {
  let data: unknown;
  try {
    data = JSON.parse(
      text
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```$/, "")
        .trim(),
    );
  } catch {
    return { ok: false, message: "AI không trả về dữ liệu đọc được. Thử ảnh rõ hơn." };
  }
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  if (!Array.isArray(d.rows)) return { ok: false, message: "AI không trả về dữ liệu đọc được. Thử ảnh rõ hơn." };
  // The image shows no year → ignore any year the model added and let completeDate() pick it.
  const dropYear = d.year_visible === false;
  const rows: DraftRow[] = d.rows
    .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && !Array.isArray(r))
    .map((r, i) => {
      // "19:00 - 20:00" written into start only
      let start = str(r.start, 20);
      let end = str(r.end, 20);
      const range = /^(.+?)\s*[-–—]\s*(.+)$/.exec(start);
      if (range && !end) [start, end] = [range[1], range[2]];
      const title = str(r.title, 200);
      const link = str(r.link, 300);
      const people = Array.isArray(r.people)
        ? r.people
        : typeof r.people === "string"
          ? r.people.split(/[,;&]| và /)
          : [];
      return {
        id: `r${i + 1}`,
        type: inferType(r.type, title),
        title,
        date: completeDate(dropYear ? str(r.date, 30).replace(/[/.-]\d{4}$|^\d{4}-/, "") : str(r.date, 30), todayKey),
        start: normTime(start),
        end: normTime(end),
        people: people
          .map((p) => str(p, 80))
          .filter(Boolean)
          .slice(0, 6),
        room: str(r.room, 20).toUpperCase(),
        link: /^https:\/\/\S+$/i.test(link) ? link : "",
        course: str(r.course, 20).toUpperCase(),
        note: str(r.note, 300),
      };
    })
    .filter((r) => r.title || r.date || r.start)
    .slice(0, IMAGE_MAX_ROWS);
  if (!rows.length) return { ok: false, message: "Không thấy dòng lịch nào trong ảnh." };
  return {
    ok: true,
    rows,
    columns: Array.isArray(d.columns)
      ? d.columns
          .map((c) => str(c, 60))
          .filter(Boolean)
          .slice(0, 20)
      : [],
    notes: str(d.notes, 500),
  };
}

// ----------------------------------------------------------------------------------------- people → accounts
// Exact name match (accents / case ignored); else a unique account whose name ends with the same last two
// words ("Thành Trung" → "Trần Thành Trung"). Anything else stays as text in the description.
export function matchPeople(names: string[], directory: { name: string; email: string }[]) {
  const emails: string[] = [];
  const unmatched: string[] = [];
  for (const raw of names) {
    const n = fold(raw);
    let hit = directory.filter((p) => fold(p.name) === n);
    if (!hit.length) {
      const tail = n.split(" ").slice(-2).join(" ");
      if (tail.includes(" ")) hit = directory.filter((p) => fold(p.name).endsWith(tail));
    }
    if (hit.length === 1) emails.push(hit[0].email);
    else unmatched.push(raw);
  }
  return { emails: [...new Set(emails)], unmatched };
}

// ----------------------------------------------------------------------------------------- table → CSVs
const PER_COHORT_FIELDS: Field[] = [
  "title",
  "date",
  "start_time",
  "end_time",
  "cohort",
  "online_url",
  "location_code",
  "assignee_emails",
  "description",
];
const FIELDS_OF: Record<RowType, Field[]> = {
  class: [
    "title",
    "date",
    "start_time",
    "end_time",
    "course_code",
    "location_code",
    "online_url",
    "assignee_emails",
    "description",
  ],
  office_hour: PER_COHORT_FIELDS,
  workshop: PER_COHORT_FIELDS,
  mentor_duty: PER_COHORT_FIELDS,
};

// One CSV per event type, with the template's own column titles (autoMap matches all of them).
// Khoá (cohorts) applies to office hour / workshop / mentor duty; a class row without its own lớp gets
// `defaultCourse`. People who match an account become "Email người phụ trách"; the rest go to the description.
export function draftToCsvs(
  rows: DraftRow[],
  opts: { cohorts: string[]; defaultCourse: string; directory: { name: string; email: string }[] },
): { template: CsvTemplate; type: RowType; csv: string; count: number }[] {
  return ROW_TYPES.map((type) => {
    const mine = rows.filter((r) => r.type === type);
    if (!mine.length) return null;
    const fields = FIELDS_OF[type];
    const lines = mine.map((r) => {
      const { emails, unmatched } = matchPeople(r.people, opts.directory);
      const description = [r.note, unmatched.length ? `Phụ trách: ${unmatched.join(", ")}` : ""]
        .filter(Boolean)
        .join(" · ");
      const value: Partial<Record<Field, string>> = {
        title: r.title,
        date: r.date,
        start_time: r.start,
        end_time: r.end,
        course_code: r.course || opts.defaultCourse,
        location_code: r.room,
        online_url: r.link,
        assignee_emails: emails.join("; "),
        cohort: opts.cohorts.join("; "),
        description,
      };
      return fields.map((f) => value[f] ?? "");
    });
    return {
      template: TEMPLATE_OF[type],
      type,
      csv: Papa.unparse([fields.map((f) => TEMPLATE_HEADER[f]), ...lines]),
      count: mine.length,
    };
  }).filter((x): x is NonNullable<typeof x> => !!x);
}
