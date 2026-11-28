import { describe, expect, it } from "vitest";
import { autoMap, parseCsv } from "./csv-import";
import {
  completeDate,
  draftToCsvs,
  imagePrompt,
  inferType,
  matchPeople,
  normTime,
  readImageTable,
} from "./image-import";

const TODAY = "2026-11-28";

describe("reading a schedule image", () => {
  it("asks for a typed table and forbids invented values", () => {
    const { system, user } = imagePrompt(TODAY);
    expect(system).toMatch(/Không bịa/);
    expect(system).toMatch(/office_hour/);
    expect(user).not.toMatch(/2026/); // no year in the prompt: the model must not copy it into dates
  });

  it("normalises times and fills the year (next year for a date long past)", () => {
    expect(normTime("19h")).toBe("19:00");
    expect(normTime("20h30")).toBe("20:30");
    expect(normTime("7:30 PM")).toBe("19:30");
    expect(normTime("abc")).toBe("");
    expect(completeDate("23/02", TODAY)).toBe("23/02/2027");
    expect(completeDate("T2 01/12", TODAY)).toBe("01/12/2026");
    expect(completeDate("15/11", TODAY)).toBe("15/11/2026"); // only 13 days ago: same year
    expect(completeDate("23/02/2026", TODAY)).toBe("23/02/2026"); // year written in the image wins
    expect(completeDate("31/02", TODAY)).toBe("");
  });

  it("guesses the type from the title when the model did not say", () => {
    expect(inferType("", "OFFICE HOUR 07")).toBe("office_hour");
    expect(inferType(undefined, "WORKSHOP 08: Tư duy Product")).toBe("workshop");
    expect(inferType("x", "Mentor duty tối")).toBe("mentor_duty");
    expect(inferType("", "Nhóm 8")).toBe("class");
    expect(inferType("workshop", "Nhóm 8")).toBe("workshop");
  });

  it("reads the model JSON into clean rows", () => {
    const r = readImageTable(
      JSON.stringify({
        columns: ["Ngày", "Giờ", "Nội dung", "Người phụ trách"],
        rows: [
          {
            type: "office_hour",
            title: "OFFICE HOUR 07",
            date: "23/02",
            start: "19h - 20h",
            people: ["Nguyễn Tiến Vũ"],
          },
          { title: "WORKSHOP 07: Phát triển sản phẩm AI", date: "24/02", start: "20:00", end: "22:00", people: "A, B" },
          { title: "", date: "", start: "" },
          "bad",
        ],
        notes: "Góc phải bị mờ",
      }),
      TODAY,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]).toMatchObject({ type: "office_hour", date: "23/02/2027", start: "19:00", end: "20:00" });
    expect(r.rows[1]).toMatchObject({ type: "workshop", people: ["A", "B"] });
    expect(r.notes).toBe("Góc phải bị mờ");
  });

  it("drops a year the model added when the image shows none", () => {
    const r = readImageTable(
      JSON.stringify({ year_visible: false, rows: [{ title: "OFFICE HOUR 07", date: "23/02/2026", start: "19:00" }] }),
      TODAY,
    );
    expect(r.ok && r.rows[0].date).toBe("23/02/2027");
    const kept = readImageTable(
      JSON.stringify({ year_visible: true, rows: [{ title: "Buổi 1", date: "23/02/2026", start: "19:00" }] }),
      TODAY,
    );
    expect(kept.ok && kept.rows[0].date).toBe("23/02/2026");
  });
});

describe("table → import drafts", () => {
  const directory = [
    { name: "Trần Thành Trung", email: "trung@x.vn" },
    { name: "Nguyễn Tiến Vũ", email: "vu@x.vn" },
    { name: "Lê Văn Vũ", email: "levu@x.vn" },
  ];

  it("matches people by name (accents ignored, unique last two words), keeps the rest as text", () => {
    expect(matchPeople(["nguyen tien vu", "Thành Trung", "Văn Vũ", "Ai Đó"], directory)).toEqual({
      emails: ["vu@x.vn", "trung@x.vn", "levu@x.vn"],
      unmatched: ["Ai Đó"],
    });
  });

  it("builds one CSV per type that the normal import maps completely", () => {
    const base = { people: [], room: "", link: "", course: "", note: "" };
    const csvs = draftToCsvs(
      [
        {
          ...base,
          id: "r1",
          type: "office_hour",
          title: "OFFICE HOUR 07",
          date: "23/02/2027",
          start: "19:00",
          end: "20:00",
          people: ["Nguyễn Tiến Vũ", "Khách Mời"],
        },
        { ...base, id: "r2", type: "class", title: "Nhóm 8", date: "25/02/2027", start: "20:00", end: "22:00" },
      ],
      { cohorts: ["K5"], defaultCourse: "L3A", directory },
    );
    expect(csvs.map((c) => [c.template, c.count])).toEqual([
      ["class_schedule", 1],
      ["office_hour", 1],
    ]);
    const office = parseCsv(csvs[1].csv);
    const m = autoMap(office.headers, "office_hour");
    expect(office.rows[0][m.assignee_emails!]).toBe("vu@x.vn");
    expect(office.rows[0][m.cohort!]).toBe("K5");
    expect(office.rows[0][m.description!]).toBe("Phụ trách: Khách Mời");
    const cls = parseCsv(csvs[0].csv);
    expect(cls.rows[0][autoMap(cls.headers, "class_schedule").course_code!]).toBe("L3A");
  });
});
