import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { htmlToText, lessonHash, lessonPayload, readLessonAi, verifyGateway, youtubeSearchUrl } from "./lesson-rules";

describe("gateway payload", () => {
  it("accepts snake_case / camelCase, one or many khoá, and turns HTML into text", () => {
    const p = lessonPayload.parse({
      id: 42,
      title: "Bài 3 — Prompt engineering",
      url: "https://preclass-online.com/lesson/42",
      content: "<p>Few-shot</p><ul><li>Chain of thought</li></ul><script>x()</script>",
      cohort: "k5",
      cohorts: ["K6", "K5"],
      dueAt: "2026-12-01T19:00:00+07:00", // older name = scheduled start
    });
    expect(p.externalId).toBe("42");
    expect(p.cohorts).toEqual(["K5", "K6"]);
    expect(p.content).toBe("Few-shot\n- Chain of thought");
    expect(p.startsAt?.toISOString()).toBe("2026-12-01T12:00:00.000Z");
    expect(p.endsAt).toBeNull();
    expect(p.availableAt).toBeNull();
  });

  it("refuses http links, bad codes and an end before the start", () => {
    expect(lessonPayload.safeParse({ id: "1", title: "Bài 1", url: "http://x.com" }).success).toBe(false);
    expect(lessonPayload.safeParse({ id: "1", title: "Bài 1", cohort: "K 5!" }).success).toBe(false);
    expect(
      lessonPayload.safeParse({ id: "1", title: "Bài 1", starts_at: "2026-12-02T19:00", ends_at: "2026-12-02T18:00" })
        .success,
    ).toBe(false);
  });
});

describe("gateway auth", () => {
  const body = '{"id":"1","title":"Bài 1"}';
  it("accepts a correct HMAC signature or bearer secret, nothing else", () => {
    const sig = `sha256=${createHmac("sha256", "s3cret").update(body).digest("hex")}`;
    expect(verifyGateway("s3cret", body, { signature: sig })).toBe(true);
    expect(verifyGateway("s3cret", body + " ", { signature: sig })).toBe(false);
    expect(verifyGateway("s3cret", body, { authorization: "Bearer s3cret" })).toBe(true);
    expect(verifyGateway("s3cret", body, { authorization: "Bearer wrong" })).toBe(false);
    expect(verifyGateway("", body, { authorization: "Bearer " })).toBe(false);
  });
});

describe("change detection", () => {
  it("changes when the content or dates change, not otherwise", () => {
    const a = { title: "Bài 1", url: null, content: "x", availableAt: null, startsAt: null, endsAt: null };
    expect(lessonHash(a)).toBe(lessonHash({ ...a }));
    expect(lessonHash(a)).not.toBe(lessonHash({ ...a, content: "y" }));
    expect(lessonHash(a)).not.toBe(lessonHash({ ...a, startsAt: new Date("2026-12-01") }));
  });
});

describe("AI answer", () => {
  it("keeps key points and searches, strips any links", () => {
    const r = readLessonAi(
      '```json\n{"summary":"Bài về prompt. Xem https://evil.example","keywords":["Few-shot — cho ví dụ mẫu","Chain of thought — suy luận từng bước www.x.com"],"searches":[{"query":"chain of thought prompting","why":"hiểu CoT"},{"query":""}]}\n```',
    );
    expect(r).not.toBeNull();
    expect(r!.summary).not.toMatch(/http|evil/);
    expect(r!.keywords[1]).not.toMatch(/www/);
    expect(r!.searches).toEqual([{ query: "chain of thought prompting", why: "hiểu CoT" }]);
  });

  it("rejects non-JSON and answers with fewer than 2 key points", () => {
    expect(readLessonAi("Xin lỗi")).toBeNull();
    expect(readLessonAi('{"keywords":["một ý"]}')).toBeNull();
  });

  it("builds YouTube SEARCH links only", () => {
    expect(youtubeSearchUrl("chain of thought")).toBe(
      "https://www.youtube.com/results?search_query=chain%20of%20thought",
    );
    expect(htmlToText("a&nbsp;&amp;&nbsp;b")).toBe("a & b");
  });
});
