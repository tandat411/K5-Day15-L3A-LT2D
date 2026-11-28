import Papa from "papaparse";
import { z } from "zod";

export const eventCsvRow = z.object({
  title: z.string().trim().min(2),
  type: z.enum(["class", "teaching", "mentor_duty", "workshop", "office_hour"]),
  starts_at: z.string().datetime({ offset: true }),
  ends_at: z.string().datetime({ offset: true }),
  timezone: z.string().default("Asia/Ho_Chi_Minh"),
  location: z.string().optional().default(""),
  course_code: z.string().optional().default(""),
  assignee_email: z.string().email().optional().or(z.literal("")),
  visibility: z.enum(["public", "assigned", "private"]).default("assigned"),
});

export function parseEventCsv(text: string) {
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim().toLowerCase() });
  const rows = parsed.data.map((row, i) => {
    const result = eventCsvRow.safeParse(row);
    return result.success ? { rowNumber: i + 2, data: result.data, error: null } : {
      rowNumber: i + 2,
      data: row,
      error: result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
    };
  });
  return { fields: parsed.meta.fields ?? [], rows, parseErrors: parsed.errors };
}
