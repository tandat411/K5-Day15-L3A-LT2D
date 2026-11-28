// CSV import core: decode → parse → map columns → validate rows → detect duplicates / conflicts →
// error report. Pure functions (no DB) so every rule is unit-tested in csv-import.test.ts.
import { createHash } from "node:crypto";
import Papa from "papaparse";
import { splitCodes } from "@/lib/cohort-rules";
import { parseVnLocal } from "@/lib/datetime";
import type { EventTypeKey } from "@/lib/event-schemas";

export const CSV_TEMPLATES = [
  "class_schedule",
  "teaching_schedule",
  "mentor_duty",
  "workshop",
  "office_hour",
  "user_accounts", // accounts, validated by src/lib/user-import.ts (needs role:assign)
] as const;
export type CsvTemplate = (typeof CSV_TEMPLATES)[number];
export const isUserTemplate = (t: CsvTemplate) => t === "user_accounts";

export const IMPORT_STATUS_LABEL: Record<string, string> = {
  uploaded: "Chờ ghép cột",
  validating: "Đang kiểm",
  previewed: "Đã xem trước",
  importing: "Đang nhập",
  completed: "Xong",
  failed: "Lỗi",
};

export const FIELDS = [
  "title",
  "date",
  "start_time",
  "end_time",
  "course_code",
  "location_code",
  "online_url",
  "assignee_emails",
  "visibility",
  "capacity",
  "summary",
  "description",
  // user_accounts
  "full_name",
  "email",
  "student_code",
  "cohort",
  "level",
  "role",
  "password",
] as const;
export type Field = (typeof FIELDS)[number];

export const FIELD_LABEL: Record<Field, string> = {
  title: "Tiêu đề",
  date: "Ngày (YYYY-MM-DD hoặc DD/MM/YYYY)",
  start_time: "Giờ bắt đầu (HH:MM)",
  end_time: "Giờ kết thúc (HH:MM)",
  course_code: "Mã lớp / khoá học",
  location_code: "Mã phòng",
  online_url: "Link online (https)",
  assignee_emails: "Email người phụ trách (cách nhau bởi ;)",
  visibility: "Hiển thị (public / internal / assigned)",
  capacity: "Sức chứa",
  summary: "Tóm tắt",
  description: "Mô tả",
  full_name: "Họ và tên",
  email: "Email",
  student_code: "MSSV (mật khẩu mặc định)",
  cohort: "Khóa (VD K5; nhiều khoá cách nhau bởi ;)",
  level: "Level (VD L3; nhiều level cách nhau bởi ;)",
  role: "Vai trò (trống = Sinh viên)",
  password: "Mật khẩu (trống = MSSV)",
};

type TemplateSpec = {
  label: string;
  eventType: EventTypeKey | null; // null = not an event template (user_accounts)
  required: Field[];
  optional: Field[];
  defaultTitle?: string;
  defaultVisibility?: "public" | "internal" | "assigned";
};

export const TEMPLATE_SPEC: Record<CsvTemplate, TemplateSpec> = {
  class_schedule: {
    label: "Lịch học",
    eventType: "class",
    required: ["title", "date", "start_time", "end_time", "course_code"],
    optional: ["location_code", "online_url", "assignee_emails", "visibility", "description"],
    defaultVisibility: "assigned",
  },
  teaching_schedule: {
    label: "Lịch dạy",
    eventType: "teaching",
    required: ["title", "date", "start_time", "end_time", "assignee_emails"],
    optional: ["course_code", "location_code", "online_url", "visibility", "description"],
    defaultVisibility: "assigned",
  },
  mentor_duty: {
    label: "Mentor duty",
    eventType: "mentor_duty",
    required: ["date", "start_time", "end_time", "assignee_emails"],
    optional: ["title", "cohort", "level", "online_url", "location_code", "visibility", "description"],
    defaultTitle: "Mentor duty",
    defaultVisibility: "assigned",
  },
  workshop: {
    label: "Workshop",
    eventType: "workshop",
    required: ["title", "date", "start_time", "end_time"],
    optional: [
      "cohort",
      "level",
      "online_url",
      "location_code",
      "assignee_emails",
      "capacity",
      "summary",
      "description",
      "visibility",
    ],
    defaultVisibility: "internal",
  },
  office_hour: {
    label: "Office hour",
    eventType: "office_hour",
    required: ["date", "start_time", "end_time"],
    optional: [
      "title",
      "cohort",
      "level",
      "online_url",
      "location_code",
      "assignee_emails",
      "visibility",
      "description",
    ],
    defaultTitle: "Office hour",
    defaultVisibility: "internal",
  },
  user_accounts: {
    label: "Tài khoản người dùng",
    eventType: null,
    required: ["full_name", "email"],
    optional: ["student_code", "cohort", "level", "course_code", "role", "password"],
  },
};

// Header aliases (compared after removing accents and punctuation), Vietnamese + English.
const ALIASES: Record<Field, string[]> = {
  title: ["title", "tieu de", "ten", "ten buoi", "name", "subject", "chu de"],
  date: ["date", "ngay", "ngay hoc", "ngay day"],
  start_time: ["start", "start time", "bat dau", "gio bat dau", "tu", "from"],
  end_time: ["end", "end time", "ket thuc", "gio ket thuc", "den", "to"],
  course_code: ["course", "course code", "lop", "ma lop", "khoa hoc", "ma khoa hoc", "class"],
  location_code: ["room", "location", "phong", "ma phong", "dia diem"],
  online_url: ["link", "url", "online", "online url", "meeting", "link online"],
  assignee_emails: [
    "email",
    "emails",
    "assignee",
    "assignees",
    "lecturer email",
    "mentor email",
    "nguoi phu trach",
    "email nguoi phu trach",
    "giang vien",
    "mentor",
    "coach",
  ],
  visibility: ["visibility", "hien thi", "quyen xem"],
  capacity: ["capacity", "suc chua", "so cho"],
  summary: ["summary", "tom tat"],
  description: ["description", "mo ta", "ghi chu", "note"],
  full_name: ["ho va ten", "ho ten", "ten", "name", "full name", "fullname", "ten hoc vien", "ten sinh vien"],
  email: ["email", "e mail", "mail", "email truong", "email nha truong", "dia chi email"],
  student_code: [
    "mssv",
    "msv",
    "ma sv",
    "ma so sinh vien",
    "ma sinh vien",
    "ma hoc vien",
    "ma so hoc vien",
    "student code",
    "student id",
  ],
  cohort: ["khoa", "cohort", "nien khoa"],
  level: ["level", "cap do", "trinh do", "lv"],
  role: ["vai tro", "role", "loai tai khoan"],
  password: ["mat khau", "password", "pass", "mk"],
};

export function normalizeHeader(h: string): string {
  return h
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// ----------------------------------------------------------------- decode + parse
export type Decoded = { ok: true; text: string } | { ok: false; message: string };

export function decodeCsv(bytes: Uint8Array): Decoded {
  try {
    let text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // BOM from Excel "CSV UTF-8"
    return { ok: true, text };
  } catch {
    return { ok: false, message: "File không phải UTF-8. Trong Excel chọn Save As → “CSV UTF-8 (Comma delimited)”." };
  }
}

export type Parsed = { headers: string[]; rows: Record<string, string>[] };

export function parseCsv(text: string): Parsed {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  const headers = (result.meta.fields ?? []).filter((h) => h !== "");
  const rows = result.data.map((r) => {
    const clean: Record<string, string> = {};
    for (const h of headers) clean[h] = (r[h] ?? "").toString().trim();
    return clean;
  });
  return { headers, rows };
}

export type Mapping = Partial<Record<Field, string>>; // field → CSV header

export function autoMap(headers: string[], template: CsvTemplate): Mapping {
  const spec = TEMPLATE_SPEC[template];
  const wanted = [...spec.required, ...spec.optional];
  const mapping: Mapping = {};
  const used = new Set<string>();
  for (const field of wanted) {
    const hit = headers.find((h) => !used.has(h) && ALIASES[field].includes(normalizeHeader(h)));
    if (hit) {
      mapping[field] = hit;
      used.add(hit);
    }
  }
  return mapping;
}

// ----------------------------------------------------------------- templates for admins (Excel files + cards)
// Column titles used in the downloadable .xlsx (each one is also an alias above, so autoMap finds it).
export const TEMPLATE_HEADER: Record<Field, string> = {
  title: "Tiêu đề",
  date: "Ngày",
  start_time: "Bắt đầu",
  end_time: "Kết thúc",
  course_code: "Lớp",
  location_code: "Phòng",
  online_url: "Link online",
  assignee_emails: "Email người phụ trách",
  visibility: "Hiển thị",
  capacity: "Sức chứa",
  summary: "Tóm tắt",
  description: "Mô tả",
  full_name: "Họ và tên",
  email: "Email",
  student_code: "MSSV",
  cohort: "Khóa",
  level: "Level",
  role: "Vai trò",
  password: "Mật khẩu",
};

// Who each template is for + one example row (invented data) for the template file.
export const TEMPLATE_INFO: Record<
  CsvTemplate,
  { group: string; forWho: string; hint: string; example: Partial<Record<Field, string>> }
> = {
  class_schedule: {
    group: "Lịch cho học viên",
    forWho: "Học viên của lớp",
    hint: "Mỗi dòng một buổi học. Học viên thuộc lớp (cột Lớp) sẽ thấy buổi đó.",
    example: {
      title: "LEC 20 — Agent nâng cao",
      date: "07/12/2026",
      start_time: "09:00",
      end_time: "13:00",
      course_code: "L3A",
      location_code: "H209",
      assignee_emails: "coach@vinuni.edu.vn",
    },
  },
  teaching_schedule: {
    group: "Lịch cho giảng viên / coach",
    forWho: "Coach",
    hint: "Buổi dạy giao cho người phụ trách — họ nhận ca trong “Việc của tôi”.",
    example: {
      title: "Dạy LEC 20",
      date: "07/12/2026",
      start_time: "09:00",
      end_time: "13:00",
      assignee_emails: "giangvien@vinuni.edu.vn",
      course_code: "L3A",
      location_code: "H209",
    },
  },
  mentor_duty: {
    group: "Ca cho mentor / lab coach",
    forWho: "Mentor, lab coach",
    hint: "Ca trực theo khoá (cột Khóa), thường online. Người có email trong file được giao ca và cần bấm “Nhận ca”.",
    example: {
      title: "Mentor duty — hỗ trợ lab",
      date: "08/12/2026",
      start_time: "14:00",
      end_time: "18:00",
      assignee_emails: "mentor@vinuni.edu.vn",
      cohort: "K5",
      online_url: "https://meet.example.com/mentor-duty",
    },
  },
  office_hour: {
    group: "Ca cho mentor / lab coach",
    forWho: "Coach, mentor (người trực) · học viên (người đến hỏi)",
    hint: "Office hour theo khoá (cột Khóa, Level), thường online; người phụ trách nhận ca như mentor duty.",
    example: {
      title: "Office hour — hỏi đáp lab",
      date: "09/12/2026",
      start_time: "19:30",
      end_time: "20:30",
      online_url: "https://meet.example.com/office-hour",
      assignee_emails: "coach@vinuni.edu.vn",
      cohort: "K5",
      level: "L3",
    },
  },
  workshop: {
    group: "Sự kiện chung",
    forWho: "Học viên các khoá được chọn (đăng ký giữ chỗ)",
    hint: "Workshop theo khoá (cột Khóa; trống = mọi khoá), thường online, có sức chứa; học viên đăng ký trong mục Workshop.",
    example: {
      title: "Workshop: Pitching cho demo",
      date: "10/12/2026",
      start_time: "09:30",
      end_time: "11:00",
      cohort: "K5; K6",
      online_url: "https://meet.example.com/pitching",
      assignee_emails: "coach@vinuni.edu.vn",
      capacity: "40",
      summary: "Luyện pitch 3 phút cho Demo Day",
    },
  },
  user_accounts: {
    group: "Tài khoản",
    forWho: "Học viên, mentor, lab coach, giảng viên",
    hint: "Tạo tài khoản theo khoá / level / lớp. Mật khẩu mặc định là MSSV.",
    example: {},
  },
};

// Which template a file most likely is, from its column titles. A template counts only when ALL its
// required columns are present; more matched columns (and more required ones) rank higher.
export function detectTemplate(headers: string[], allowed: readonly CsvTemplate[]): CsvTemplate[] {
  return allowed
    .map((t) => {
      const mapping = autoMap(headers, t);
      const spec = TEMPLATE_SPEC[t];
      const complete = spec.required.every((f) => mapping[f]);
      return { t, complete, score: Object.keys(mapping).length * 10 + spec.required.length };
    })
    .filter((x) => x.complete)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.t);
}

export function missingRequired(mapping: Mapping, template: CsvTemplate): Field[] {
  return TEMPLATE_SPEC[template].required.filter((f) => !mapping[f]);
}

// ----------------------------------------------------------------- row validation
export type Lookups = {
  courses: Map<string, string>; // CODE (upper) → id
  locations: Map<string, string>; // CODE (upper) → id
  users: Map<string, string>; // email (lower) → id
};

export type ImportRow = {
  rowNumber: number; // 1 = first data row (header is row 0)
  importKey: string;
  typeKey: EventTypeKey;
  title: string;
  startsAt: Date;
  endsAt: Date;
  courseId: string | null;
  locationId: string | null;
  onlineUrl: string | null;
  visibility: "public" | "internal" | "assigned";
  assigneeIds: string[];
  cohorts: string[]; // khoá the event is for (per-khoá types); empty = everyone
  levels: string[];
  capacity: number | null;
  summary: string | null;
  description: string | null;
};

export type RowError = { rowNumber: number; column: string | null; message: string };

export function parseDate(value: string): string | null {
  let y: string, mo: string, d: string;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (m) [, y, mo, d] = m;
  else {
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
    if (!m) return null;
    [, d, mo, y] = m;
  }
  if (Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31) return null;
  return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

export function parseTime(value: string): string | null {
  const m = /^(\d{1,2})(?::|h)(\d{2})?$/i.exec(value.replace(/\s+/g, ""));
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? "0");
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export function importKeyFor(template: CsvTemplate, parts: (string | null)[]): string {
  return createHash("sha256")
    .update([template, ...parts.map((p) => (p ?? "").toLowerCase())].join("|"))
    .digest("hex");
}

export function validateRow(
  raw: Record<string, string>,
  rowNumber: number,
  mapping: Mapping,
  template: CsvTemplate,
  lookups: Lookups,
): { ok: true; row: ImportRow } | { ok: false; errors: RowError[] } {
  const spec = TEMPLATE_SPEC[template];
  const get = (f: Field) => (mapping[f] ? (raw[mapping[f]!] ?? "").trim() : "");
  const errors: RowError[] = [];
  const err = (f: Field | null, message: string) =>
    errors.push({ rowNumber, column: f ? (mapping[f] ?? f) : null, message });

  for (const f of spec.required) if (!get(f)) err(f, "Thiếu giá trị bắt buộc");

  const title = get("title") || spec.defaultTitle || "";
  if (title.length > 200) err("title", "Tiêu đề dài quá 200 ký tự");

  const day = get("date") ? parseDate(get("date")) : null;
  if (get("date") && !day) err("date", `Ngày không hợp lệ: “${get("date")}”`);
  const start = get("start_time") ? parseTime(get("start_time")) : null;
  if (get("start_time") && !start) err("start_time", `Giờ không hợp lệ: “${get("start_time")}”`);
  const end = get("end_time") ? parseTime(get("end_time")) : null;
  if (get("end_time") && !end) err("end_time", `Giờ không hợp lệ: “${get("end_time")}”`);
  const startsAt = day && start ? parseVnLocal(`${day}T${start}`) : null;
  const endsAt = day && end ? parseVnLocal(`${day}T${end}`) : null;
  if (day && start && !startsAt) err("date", `Ngày không tồn tại: “${get("date")}”`);
  if (startsAt && endsAt && endsAt <= startsAt) err("end_time", "Giờ kết thúc phải sau giờ bắt đầu");

  const courseCode = get("course_code").toUpperCase();
  const courseId = courseCode ? (lookups.courses.get(courseCode) ?? null) : null;
  if (courseCode && !courseId) err("course_code", `Khoá học không tồn tại: ${courseCode}`);

  const locationCode = get("location_code").toUpperCase();
  const locationId = locationCode ? (lookups.locations.get(locationCode) ?? null) : null;
  if (locationCode && !locationId) err("location_code", `Phòng không tồn tại: ${locationCode}`);

  const onlineUrl = get("online_url") || null;
  if (onlineUrl && !/^https:\/\/[^\s]+$/i.test(onlineUrl)) err("online_url", "Link phải bắt đầu bằng https://");

  const assigneeIds: string[] = [];
  for (const email of get("assignee_emails")
    .split(/[;,]/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)) {
    const id = lookups.users.get(email);
    if (id) assigneeIds.push(id);
    else err("assignee_emails", `Không có người dùng với email ${email}`);
  }

  const vis = get("visibility").toLowerCase() || spec.defaultVisibility || "internal";
  if (!["public", "internal", "assigned"].includes(vis)) err("visibility", `Hiển thị không hợp lệ: ${vis}`);

  let capacity: number | null = null;
  if (get("capacity")) {
    capacity = Number(get("capacity"));
    if (!Number.isInteger(capacity) || capacity < 1) err("capacity", "Sức chứa phải là số nguyên ≥ 1");
  }

  // Khoá / level: "K5; K6" → ["K5","K6"] (only the per-khoá templates have these columns).
  const cohorts = splitCodes(get("cohort"));
  const levels = splitCodes(get("level"));

  if (errors.length || !startsAt || !endsAt) return { ok: false, errors };
  return {
    ok: true,
    row: {
      rowNumber,
      importKey: importKeyFor(template, [
        title,
        startsAt.toISOString(),
        endsAt.toISOString(),
        courseCode,
        locationCode,
      ]),
      typeKey: spec.eventType!, // validateRow is only called for event templates
      title,
      startsAt,
      endsAt,
      courseId,
      locationId,
      onlineUrl,
      visibility: vis as ImportRow["visibility"],
      assigneeIds: [...new Set(assigneeIds)],
      cohorts,
      levels,
      capacity,
      summary: get("summary") || null,
      description: get("description") || null,
    },
  };
}

export function validateAll(rows: Record<string, string>[], mapping: Mapping, template: CsvTemplate, lookups: Lookups) {
  const valid: ImportRow[] = [];
  const errors: RowError[] = [];
  const seen = new Map<string, number>();
  rows.forEach((raw, i) => {
    const res = validateRow(raw, i + 1, mapping, template, lookups);
    if (!res.ok) {
      errors.push(...res.errors);
      return;
    }
    const first = seen.get(res.row.importKey);
    if (first !== undefined) {
      errors.push({ rowNumber: i + 1, column: null, message: `Trùng với dòng ${first} trong cùng file` });
      return;
    }
    seen.set(res.row.importKey, i + 1);
    valid.push(res.row);
  });
  return { valid, errors };
}

// ----------------------------------------------------------------- conflicts with existing events
export type ExistingEvent = {
  importKey: string | null;
  title: string;
  startsAt: Date;
  endsAt: Date;
  locationId: string | null;
  assigneeIds: string[];
};

// A row conflicts when it overlaps an existing event in the same room or with a shared person.
// Events created by an earlier run of the same row (same importKey) are not conflicts: they get updated.
export function findRowConflicts(rows: ImportRow[], existing: ExistingEvent[]): RowError[] {
  const errors: RowError[] = [];
  for (const row of rows) {
    const hit = existing.find(
      (e) =>
        e.importKey !== row.importKey &&
        e.startsAt < row.endsAt &&
        e.endsAt > row.startsAt &&
        ((row.locationId && e.locationId === row.locationId) || row.assigneeIds.some((a) => e.assigneeIds.includes(a))),
    );
    if (hit) {
      const why = row.locationId && hit.locationId === row.locationId ? "trùng phòng" : "trùng người phụ trách";
      errors.push({ rowNumber: row.rowNumber, column: null, message: `Trùng lịch (${why}) với “${hit.title}”` });
    }
  }
  return errors;
}

// ----------------------------------------------------------------- error report
// Prevent CSV/formula injection when the report is opened in Excel / Sheets.
export function safeCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export function buildErrorCsv(errors: RowError[], rows: Record<string, string>[], headers: string[]): string {
  const byRow = new Map<number, string[]>();
  for (const e of errors)
    byRow.set(e.rowNumber, [...(byRow.get(e.rowNumber) ?? []), e.column ? `${e.column}: ${e.message}` : e.message]);
  const data = [...byRow.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rowNumber, messages]) => [
      String(rowNumber + 1), // spreadsheet line number (header = line 1)
      safeCell(messages.join(" | ")),
      ...headers.map((h) => safeCell(rows[rowNumber - 1]?.[h] ?? "")),
    ]);
  return "﻿" + Papa.unparse({ fields: ["dong", "loi", ...headers], data });
}
