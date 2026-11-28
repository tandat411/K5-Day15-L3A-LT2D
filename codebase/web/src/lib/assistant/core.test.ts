import { describe, expect, it } from "vitest";
import {
  assemble,
  checkOutput,
  daysInText,
  describeRange,
  findConflicts,
  parseRange,
  readModelJson,
  type Announcement,
  type Session,
} from "./core";

const TODAY = "2026-11-25"; // a Wednesday

describe("parseRange", () => {
  it("reads relative days", () => {
    expect(parseRange("hôm nay học gì?", TODAY)).toMatchObject({ from: TODAY, to: TODAY });
    expect(parseRange("Mai học mấy giờ", TODAY)).toMatchObject({ from: "2026-11-26", to: "2026-11-26" });
    expect(parseRange("ngày kia có lab không", TODAY)).toMatchObject({ from: "2026-11-27" });
    expect(parseRange("hôm qua phòng nào", TODAY)).toMatchObject({ from: "2026-11-24" });
  });
  it("reads weekdays this week / next week", () => {
    expect(parseRange("Thứ 7 này học phòng nào?", TODAY)).toMatchObject({ from: "2026-11-28", to: "2026-11-28" });
    expect(parseRange("thứ hai học gì", TODAY).from).toBe("2026-11-30"); // Monday already passed → next one
    expect(parseRange("thứ 3 tuần sau", TODAY).from).toBe("2026-12-01");
    expect(parseRange("chủ nhật", TODAY).from).toBe("2026-11-29");
    expect(parseRange("thứ tư tuần sau học gì?", TODAY).from).toBe("2026-12-02"); // "ư" at the word end
    expect(parseRange("Thứ Năm này", TODAY).from).toBe("2026-11-26");
  });
  it("reads weeks, weekends, explicit dates and defaults", () => {
    expect(parseRange("tuần này có đổi phòng không", TODAY)).toMatchObject({ from: "2026-11-23", to: "2026-11-29" });
    expect(parseRange("tuần sau", TODAY)).toMatchObject({ from: "2026-11-30", to: "2026-12-06" });
    expect(parseRange("cuối tuần", TODAY)).toMatchObject({ from: "2026-11-28", to: "2026-11-29" });
    expect(parseRange("lịch ngày 2/12", TODAY)).toMatchObject({ from: "2026-12-02", to: "2026-12-02" });
    expect(parseRange("28-30/11", TODAY)).toMatchObject({ from: "2026-11-28", to: "2026-11-30" });
    expect(parseRange("31/2", TODAY).label).toBe("hôm nay và ngày mai"); // impossible date ignored
    expect(parseRange("buổi tiếp theo", TODAY)).toMatchObject({ from: TODAY, to: "2026-12-25" });
  });
});

describe("describeRange", () => {
  it("labels single days and ranges", () => {
    expect(describeRange(parseRange("mai", TODAY))).toBe("ngày mai (26/11)");
    expect(describeRange(parseRange("2/12", TODAY))).toBe("ngày 02/12");
    expect(describeRange(parseRange("tuần này", TODAY))).toBe("tuần này (23/11–29/11)");
  });
});

describe("daysInText", () => {
  it("finds dd/mm, else mai / nay relative to the post", () => {
    expect(daysInText("LAB 28/11 đổi sang H305", "2026-11-27")).toEqual(["2026-11-28"]);
    expect(daysInText("Sáng mai học online", "2026-11-27")).toEqual(["2026-11-28"]);
    expect(daysInText("Tối nay có office hour", "2026-11-27")).toEqual(["2026-11-27"]);
  });
});

const session = (over: Partial<Session> = {}): Session => ({
  key: "B1",
  eventId: "e1",
  title: "LAB — Thực hành agent",
  typeLabel: "Lớp học",
  dayKey: "2026-11-28",
  start: "14:00",
  end: "18:00",
  room: "H201",
  online: false,
  courseCode: "L3A",
  people: ["Coach A"],
  past: false,
  ...over,
});
const ann = (key: string, content: string, over: Partial<Announcement> = {}): Announcement => ({
  key,
  id: key,
  channel: "discord",
  official: true,
  author: "BTC",
  postedAt: "27/11 20:00",
  postedDayKey: "2026-11-27",
  content,
  days: daysInText(content, "2026-11-27"),
  ...over,
});

describe("findConflicts (code safety net)", () => {
  it("flags two official notices with different start times", () => {
    const c = findConflicts([session()], [ann("TB1", "LAB 28/11 bắt đầu 14:00"), ann("TB2", "LAB 28/11 dời sang 15h")]);
    expect(c).toHaveLength(1);
    expect(c[0].reason).toMatch(/14:00 theo TB1; 15:00 theo TB2/);
  });
  it("ignores unofficial messages and resolved corrections", () => {
    expect(
      findConflicts([session()], [ann("TB1", "LAB 28/11 14:00"), ann("TB2", "LAB 28/11 15:00", { official: false })]),
    ).toEqual([]);
    expect(
      findConflicts([session()], [ann("TB1", "LAB 28/11 14:00"), ann("TB2", "Đính chính: LAB 28/11 15:00")]),
    ).toEqual([]);
  });
});

describe("readModelJson + checkOutput (step 6)", () => {
  const keys = new Set(["B1"]);
  const annKeys = new Set(["TB1"]);
  it("accepts valid JSON (even fenced) and drops unknown sessions / labels / sources", () => {
    const out = readModelJson(
      '```json\n{"tom_tat":"Thứ 7 có 1 buổi.","buoi":[{"ma_buoi":"B1","nhan":"co_thay_doi","thay_doi":"H201 → H305","nguon":["TB1","TB9"]},{"ma_buoi":"B7","nhan":"da_chot"}],"hoi_admin":{"can":false}}\n```',
      keys,
      annKeys,
    );
    expect(out?.summary).toBe("Thứ 7 có 1 buổi.");
    expect(out?.sessions.get("B1")).toEqual({ label: "co_thay_doi", change: "H201 → H305", sources: ["TB1"] });
    expect(out?.sessions.has("B7")).toBe(false);
  });
  it("rejects non-JSON", () => {
    expect(readModelJson("Xin chào", keys, annKeys)).toBeNull();
  });
  it("blocks rooms, links and emails that are not in the sources", () => {
    const ctx = {
      question: "phòng nào?",
      sessions: [session()],
      anns: [ann("TB1", "LAB 28/11 đổi sang H305, link https://meet.example/abc")],
      knownRooms: ["H201", "H305", "LAB1"],
    };
    expect(checkOutput(["H201 → H305 https://meet.example/abc"], ctx)).toEqual([]);
    expect(checkOutput(["Học ở H999, xem https://evil.example, hỏi x@y.vn"], ctx)).toEqual([
      "phòng H999 không có trong nguồn",
      "link https://evil.example không có trong nguồn chính thức",
      "email x@y.vn không có trong nguồn",
    ]);
  });
});

describe("assemble", () => {
  it("code-detected conflict overrides the model label; fallback flags related notices", () => {
    const anns = [ann("TB1", "LAB 28/11 14:00"), ann("TB2", "LAB 28/11 15:00")];
    const conflicts = findConflicts([session()], anns);
    const model = readModelJson(
      '{"tom_tat":"ok","buoi":[{"ma_buoi":"B1","nhan":"da_chot"}]}',
      new Set(["B1"]),
      new Set(),
    );
    const a = assemble({ rangeLabel: "ngày 28/11", sessions: [session()], anns, conflicts, model, escalated: true });
    expect(a.sessions[0].label).toBe("lech_nguon");
    expect(a.sessions[0].sources).toEqual(["TB1", "TB2"]);

    const f = assemble({
      rangeLabel: "ngày mai",
      sessions: [session()],
      anns: [ann("TB1", "LAB 28/11 đổi phòng H305")],
      conflicts: [],
      model: null,
      fallbackReason: "chưa cấu hình AI",
      escalated: false,
    });
    expect(f.mode).toBe("fallback");
    expect(f.sessions[0].label).toBe("xem_thong_bao");
    expect(f.summary).toMatch(/Ngày mai có 1 buổi/);
  });
});

describe("topic → where to look", () => {
  it("finds the feature a question is about (with or without accents)", async () => {
    const { detectTopic } = await import("./core");
    expect(detectTopic("có mentor duty không")).toEqual({ types: ["mentor_duty"], todo: false, preclass: false });
    expect(detectTopic("ca truc tuan nay")).toMatchObject({ types: ["mentor_duty"] });
    expect(detectTopic("có thông tin nào tôi cần đăng ký không")).toEqual({ types: [], todo: true, preclass: false });
    expect(detectTopic("Bài học trước tuần này?")).toMatchObject({ types: ["preclass"], preclass: true });
    expect(detectTopic("Office hour và lịch học ngày mai")?.types?.sort()).toEqual([
      "class",
      "office_hour",
      "teaching",
    ]);
    expect(detectTopic("Hôm nay học gì?")).toEqual({ types: null, todo: false, preclass: false });
    expect(detectTopic("Tuần này có đổi phòng hay đổi giờ không?")).toEqual({
      types: null,
      todo: false,
      preclass: false,
    });
  });

  it("looks 14 days ahead for a feature question without a date, keeps explicit dates", async () => {
    const { detectTopic, rangeFor } = await import("./core");
    const today = "2026-11-28";
    expect(rangeFor("có mentor duty không", today, detectTopic("có mentor duty không"))).toEqual({
      from: "2026-11-28",
      to: "2026-12-11",
      label: "14 ngày tới",
    });
    expect(rangeFor("mentor duty ngày mai", today, detectTopic("mentor duty ngày mai")).label).toBe("ngày mai");
    expect(rangeFor("Hôm nay học gì?", today, detectTopic("Hôm nay học gì?")).label).toBe("hôm nay");
    expect(rangeFor("lịch của tôi", today, detectTopic("lịch của tôi")).label).toBe("hôm nay và ngày mai");
  });

  it("says what is missing in the words of the question, and adds to-dos / lessons", async () => {
    const { assemble } = await import("./core");
    const base = { rangeLabel: "14 ngày tới", sessions: [], anns: [], conflicts: [], model: null, escalated: false };
    expect(assemble({ ...base, noun: "ca mentor duty" }).summary).toBe("Không có ca mentor duty nào 14 ngày tới.");
    const todo = assemble({
      ...base,
      noSchedule: true,
      todos: [{ id: "1", title: "Chọn track", kind: "registration", due: null, href: "/thong-bao" }],
    });
    expect(todo.summary).toBe("Bạn có 1 việc cần xem, trong đó 1 mục cần đăng ký.");
    expect(todo.todos).toHaveLength(1);
    expect(assemble({ ...base, noSchedule: true, todos: [] }).summary).toMatch(/không có thông báo/);
  });
});

describe("summary wording", () => {
  it("replaces session codes the model still wrote with the session title", async () => {
    const { assemble } = await import("./core");
    const s = {
      key: "B1",
      eventId: "e",
      title: "LEC — Nhập môn AI",
      typeLabel: "Lớp học",
      dayKey: "2026-11-28",
      start: "09:00",
      end: "13:00",
      room: "H209",
      online: false,
      courseCode: null,
      people: [],
      past: true,
    };
    const r = assemble({
      rangeLabel: "hôm nay",
      sessions: [s],
      anns: [],
      conflicts: [],
      escalated: false,
      model: {
        summary: "Buổi sáng B1 đã qua; (B1) học ở H209.",
        sessions: new Map(),
        askAdmin: { needed: false, key: "", reason: "" },
      },
    });
    expect(r.summary).toBe("Buổi sáng “LEC — Nhập môn AI” đã qua; “LEC — Nhập môn AI” học ở H209.");
  });
});
