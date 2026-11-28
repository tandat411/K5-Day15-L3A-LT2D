// "Đọc ảnh lịch": a photo / poster / screenshot of a schedule → rows for the normal import pipeline.
// Pure (prompt + reading the model's JSON), unit-tested in ai-settings.test.ts. The model only
// copies what it sees; the result is an import DRAFT the admin checks in "Xem trước" before anything
// is saved. Account import is not offered here (personal data does not go to the model).
import Papa from "papaparse";
import {
  CSV_TEMPLATES,
  isUserTemplate,
  TEMPLATE_HEADER,
  TEMPLATE_SPEC,
  type CsvTemplate,
  type Field,
} from "@/lib/csv-import";

export const IMAGE_TEMPLATES = CSV_TEMPLATES.filter((t) => !isUserTemplate(t));
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_MAX_ROWS = 300;

const fieldsOf = (t: CsvTemplate): Field[] => [...TEMPLATE_SPEC[t].required, ...TEMPLATE_SPEC[t].optional];

const HINT: Partial<Record<Field, string>> = {
  date: "DD/MM/YYYY",
  start_time: "HH:MM, 24h",
  end_time: "HH:MM, 24h",
  assignee_emails: "only emails written in the image, separated by ;",
  visibility: "leave empty",
  online_url: "full https link if written",
};

export function imagePrompt(template: CsvTemplate, todayKey: string): { system: string; user: string } {
  const fields = fieldsOf(template);
  const year = todayKey.slice(0, 4);
  const system = [
    "You read a picture of a university schedule (timetable, poster, screenshot) and copy it into rows.",
    "Copy only what is visible. Never invent a date, time, room, person, email or link.",
    'If a value is not in the picture, use "". If you cannot read the picture as a schedule, return no rows.',
    `If a date has no year, use ${year}. One row per session; a session listed on several days = several rows.`,
    'Answer with JSON only: {"rows":[{...}],"notes":"short note in Vietnamese about anything unclear"}.',
  ].join("\n");
  const user = [
    `Schedule type: ${TEMPLATE_SPEC[template].label}.`,
    "Keys for each row:",
    ...fields.map((f) => `- ${f}: ${TEMPLATE_HEADER[f]}${HINT[f] ? ` (${HINT[f]})` : ""}`),
  ].join("\n");
  return { system, user };
}

export type ImageRows = { ok: true; csv: string; rows: number; notes: string } | { ok: false; message: string };

// Model JSON → CSV with the template's Vietnamese headers (so autoMap matches every column).
export function imageRowsToCsv(template: CsvTemplate, text: string): ImageRows {
  const json = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/, "")
    .trim();
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, message: "AI không trả về dữ liệu đọc được. Thử ảnh rõ hơn." };
  }
  const d = (data && typeof data === "object" ? data : {}) as { rows?: unknown; notes?: unknown };
  if (!Array.isArray(d.rows)) return { ok: false, message: "AI không trả về dữ liệu đọc được. Thử ảnh rõ hơn." };

  const fields = fieldsOf(template);
  const cell = (v: unknown) =>
    typeof v === "string" ? v.replace(/\s+/g, " ").trim() : typeof v === "number" ? String(v) : "";
  const rows = d.rows
    .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && !Array.isArray(r))
    .map((r) => fields.map((f) => cell(r[f])))
    .filter((r) => r.some(Boolean))
    .slice(0, IMAGE_MAX_ROWS);
  if (!rows.length) return { ok: false, message: "Không thấy dòng lịch nào trong ảnh." };
  return {
    ok: true,
    csv: Papa.unparse([fields.map((f) => TEMPLATE_HEADER[f]), ...rows]),
    rows: rows.length,
    notes: typeof d.notes === "string" ? d.notes.trim().slice(0, 500) : "",
  };
}
