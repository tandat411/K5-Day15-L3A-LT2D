import { describe, expect, it } from "vitest";
import { parseEventCsv } from "./csv";

describe("parseEventCsv", () => {
  it("accepts an event row with Vietnamese UTF-8 text and an explicit timezone", () => {
    const result = parseEventCsv("title,type,starts_at,ends_at\nOffice hour · Trí tuệ nhân tạo,office_hour,2026-12-02T10:00:00+07:00,2026-12-02T11:00:00+07:00");
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].error).toBeNull();
    expect(result.rows[0].data.title).toContain("Trí tuệ nhân tạo");
  });

  it("reports missing required fields on the source row", () => {
    const result = parseEventCsv("title,type,starts_at,ends_at\nWorkshop,workshop,,2026-12-02T11:00:00+07:00");
    expect(result.rows[0].rowNumber).toBe(2);
    expect(result.rows[0].error).toContain("starts_at");
  });

  it("rejects an unsupported event type", () => {
    const result = parseEventCsv("title,type,starts_at,ends_at\nClass,exam,2026-12-02T10:00:00+07:00,2026-12-02T11:00:00+07:00");
    expect(result.rows[0].error).toContain("type");
  });
});
