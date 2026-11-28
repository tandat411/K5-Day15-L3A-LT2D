import { describe, expect, it } from "vitest";
import {
  autoMap,
  buildErrorCsv,
  CSV_TEMPLATES,
  detectTemplate,
  TEMPLATE_HEADER,
  TEMPLATE_SPEC,
  decodeCsv,
  findRowConflicts,
  missingRequired,
  parseCsv,
  parseDate,
  parseTime,
  safeCell,
  validateAll,
  type Lookups,
} from "./csv-import";

const lookups: Lookups = {
  courses: new Map([["L3A", "course-1"]]),
  locations: new Map([
    ["H209", "loc-1"],
    ["C401", "loc-2"],
  ]),
  users: new Map([["lecturer@demo.local", "user-1"]]),
};

const enc = (s: string) => new TextEncoder().encode(s);
const VALID =
  "Tiêu đề,Ngày,Bắt đầu,Kết thúc,Lớp,Phòng,Email\n" +
  "LEC 1,2026-12-01,09:00,13:00,L3A,H209,lecturer@demo.local\n" +
  "LAB 1,01/12/2026,14h00,18:00,l3a,c401,\n";

describe("decode", () => {
  it("accepts UTF-8 with or without BOM", () => {
    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...enc("a,b\n1,2")]);
    expect(decodeCsv(withBom)).toEqual({ ok: true, text: "a,b\n1,2" });
    expect(decodeCsv(enc("Ngày,Phòng"))).toEqual({ ok: true, text: "Ngày,Phòng" });
  });
  it("rejects non UTF-8 (e.g. Windows-1258 / 1252 bytes)", () => {
    const r = decodeCsv(new Uint8Array([0x4e, 0x67, 0xe0, 0x79])); // "Ngày" in a legacy code page
    expect(r.ok).toBe(false);
  });
});

describe("parse + auto mapping", () => {
  it("maps Vietnamese headers with accents", () => {
    const { headers } = parseCsv(VALID);
    const m = autoMap(headers, "class_schedule");
    expect(m).toMatchObject({
      title: "Tiêu đề",
      date: "Ngày",
      start_time: "Bắt đầu",
      end_time: "Kết thúc",
      course_code: "Lớp",
    });
    expect(missingRequired(m, "class_schedule")).toEqual([]);
  });
  it("reports missing required columns", () => {
    const { headers } = parseCsv("title,date\nA,2026-12-01");
    expect(missingRequired(autoMap(headers, "class_schedule"), "class_schedule")).toEqual([
      "start_time",
      "end_time",
      "course_code",
    ]);
  });
  it("skips blank lines", () => {
    expect(parseCsv("a,b\n1,2\n\n,\n3,4\n").rows).toHaveLength(2);
  });
});

describe("dates and times", () => {
  it("parses common formats", () => {
    expect(parseDate("2026-12-01")).toBe("2026-12-01");
    expect(parseDate("1/12/2026")).toBe("2026-12-01");
    expect(parseTime("9:00")).toBe("09:00");
    expect(parseTime("14h")).toBe("14:00");
    expect(parseTime("14h30")).toBe("14:30");
  });
  it("rejects bad values", () => {
    expect(parseDate("2026/12/01")).toBeNull();
    expect(parseDate("2026-13-01")).toBeNull();
    expect(parseDate("32/12/2026")).toBeNull();
    expect(parseTime("25:00")).toBeNull();
    expect(parseTime("9.00")).toBeNull();
  });
});

describe("validateAll", () => {
  const run = (csv: string, template: "class_schedule" | "mentor_duty" = "class_schedule") => {
    const { headers, rows } = parseCsv(csv);
    return validateAll(rows, autoMap(headers, template), template, lookups);
  };

  it("valid file → all rows valid, codes case-insensitive, times in UTC", () => {
    const r = run(VALID);
    expect(r.errors).toEqual([]);
    expect(r.valid).toHaveLength(2);
    expect(r.valid[0].startsAt.toISOString()).toBe("2026-12-01T02:00:00.000Z");
    expect(r.valid[0].assigneeIds).toEqual(["user-1"]);
    expect(r.valid[1].locationId).toBe("loc-2");
  });

  it("collects one error per problem with the row number", () => {
    const r = run(
      "Tiêu đề,Ngày,Bắt đầu,Kết thúc,Lớp,Phòng,Email\n" +
        "A,2026-13-01,09:00,10:00,L3A,H209,\n" +
        "B,2026-12-01,10:00,09:00,L3A,H209,\n" +
        "C,2026-12-01,09:00,10:00,XYZ,Z999,nobody@x.com\n" +
        "D,2026-12-01,25:00,10:00,L3A,,\n",
    );
    expect(r.valid).toHaveLength(0);
    expect(r.errors.find((e) => e.rowNumber === 1)?.message).toMatch(/Ngày/);
    expect(r.errors.find((e) => e.rowNumber === 2)?.message).toMatch(/kết thúc/);
    expect(r.errors.filter((e) => e.rowNumber === 3).map((e) => e.message)).toEqual([
      "Khoá học không tồn tại: XYZ",
      "Phòng không tồn tại: Z999",
      "Không có người dùng với email nobody@x.com",
    ]);
    expect(r.errors.find((e) => e.rowNumber === 4)?.column).toBe("Bắt đầu");
  });

  it("flags duplicate rows inside the same file", () => {
    const line = "LEC 1,2026-12-01,09:00,13:00,L3A,H209,\n";
    const r = run("Tiêu đề,Ngày,Bắt đầu,Kết thúc,Lớp,Phòng,Email\n" + line + line);
    expect(r.valid).toHaveLength(1);
    expect(r.errors[0]).toMatchObject({ rowNumber: 2, message: "Trùng với dòng 1 trong cùng file" });
  });

  it("gives the same import key on a re-run (idempotent import)", () => {
    expect(run(VALID).valid.map((v) => v.importKey)).toEqual(run(VALID).valid.map((v) => v.importKey));
  });

  it("uses template defaults (mentor duty without a title)", () => {
    const r = run("Ngày,Bắt đầu,Kết thúc,Email\n2026-12-02,14:00,18:00,lecturer@demo.local\n", "mentor_duty");
    expect(r.valid[0]).toMatchObject({ title: "Mentor duty", typeKey: "mentor_duty", visibility: "assigned" });
  });
});

describe("conflicts with existing events", () => {
  const { headers, rows } = parseCsv(VALID);
  const { valid } = validateAll(rows, autoMap(headers, "class_schedule"), "class_schedule", lookups);

  it("same room overlapping → conflict; same importKey (earlier run) → not a conflict", () => {
    const existing = [
      {
        importKey: "other",
        title: "Họp",
        startsAt: new Date("2026-12-01T03:00:00Z"),
        endsAt: new Date("2026-12-01T04:00:00Z"),
        locationId: "loc-1",
        assigneeIds: [],
      },
      {
        importKey: valid[1].importKey,
        title: "LAB 1",
        startsAt: valid[1].startsAt,
        endsAt: valid[1].endsAt,
        locationId: "loc-2",
        assigneeIds: [],
      },
    ];
    const errors = findRowConflicts(valid, existing);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ rowNumber: 1 });
    expect(errors[0].message).toMatch(/trùng phòng/);
  });
});

describe("error report", () => {
  it("neutralises formulas (CSV injection)", () => {
    expect(safeCell('=HYPERLINK("http://x")')).toBe('\'=HYPERLINK("http://x")');
    expect(safeCell("+1")).toBe("'+1");
    expect(safeCell("LEC 1")).toBe("LEC 1");
  });
  it("lists each failing row once with its spreadsheet line and original values", () => {
    const csv = buildErrorCsv(
      [
        { rowNumber: 2, column: "Phòng", message: "Phòng không tồn tại: Z" },
        { rowNumber: 2, column: null, message: "Trùng lịch" },
      ],
      [{ "Tiêu đề": "A" }, { "Tiêu đề": "=cmd()" }],
      ["Tiêu đề"],
    );
    const lines = csv.replace("﻿", "").trim().split(/\r?\n/);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("3,"); // data row 2 is line 3 in the sheet
    expect(lines[1]).toContain("Phòng: Phòng không tồn tại: Z | Trùng lịch");
    expect(lines[1]).toContain("'=cmd()");
  });
});

describe("import templates for admins", () => {
  it("every downloadable template's column titles are recognised by autoMap", () => {
    for (const t of CSV_TEMPLATES) {
      const spec = TEMPLATE_SPEC[t];
      const fields = [...spec.required, ...spec.optional];
      const headers = fields.map((f) => TEMPLATE_HEADER[f]);
      expect(autoMap(headers, t), t).toEqual(Object.fromEntries(fields.map((f) => [f, TEMPLATE_HEADER[f]])));
    }
  });
  it("detects the kind of file from its columns", () => {
    const all = CSV_TEMPLATES;
    expect(detectTemplate(["Họ và tên", "Email", "MSSV", "Khóa"], all)[0]).toBe("user_accounts");
    expect(detectTemplate(["Ngày", "Bắt đầu", "Kết thúc", "Email", "Phòng"], all)[0]).toBe("mentor_duty");
    expect(detectTemplate(["Tiêu đề", "Ngày", "Bắt đầu", "Kết thúc", "Lớp", "Phòng"], all)[0]).toBe("class_schedule");
    expect(detectTemplate(["Tiêu đề", "Ngày", "Bắt đầu", "Kết thúc", "Sức chứa", "Tóm tắt"], all)[0]).toBe("workshop");
    expect(detectTemplate(["Tên", "Số điện thoại"], all)).toEqual([]);
  });
});
