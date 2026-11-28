import { describe, expect, it } from "vitest";
import { buildCrumbs, originHref } from "./breadcrumbs";

const ID = "5cfd3a7b-526e-40da-94eb-38715729f900";
const labels = { [ID]: "LEC — Nhập môn AI" };

describe("buildCrumbs", () => {
  it("is empty on the dashboard, otherwise starts at Trang chính and ends without a link", () => {
    expect(buildCrumbs("/dashboard")).toEqual([]);
    expect(buildCrumbs("/calendar")).toEqual([
      { label: "Trang chính", href: "/dashboard" },
      { label: "Lịch", href: null },
    ]);
  });

  it("follows the URL, skips segments without a page and names detail pages", () => {
    expect(buildCrumbs(`/calendar/events/${ID}/edit`, { labels })).toEqual([
      { label: "Trang chính", href: "/dashboard" },
      { label: "Lịch", href: "/calendar" },
      { label: "LEC — Nhập môn AI", href: `/calendar/events/${ID}` },
      { label: "Sửa", href: null },
    ]);
    expect(buildCrumbs("/admin/notices/new").map((c) => c.label)).toEqual([
      "Trang chính",
      "Bảng tin & nhắc việc",
      "Tạo mới",
    ]);
  });

  it("shows where the person came from (?from=) and keeps it on deeper links", () => {
    expect(buildCrumbs(`/calendar/events/${ID}/edit`, { labels, from: "shifts" })).toEqual([
      { label: "Trang chính", href: "/dashboard" },
      { label: "Phân công ca", href: "/admin/shifts" },
      { label: "LEC — Nhập môn AI", href: `/calendar/events/${ID}?from=shifts` },
      { label: "Sửa", href: null },
    ]);
    expect(buildCrumbs(`/calendar/events/${ID}`, { labels, from: "dashboard" }).map((c) => c.label)).toEqual([
      "Trang chính",
      "LEC — Nhập môn AI",
    ]);
  });

  it("ignores unknown origins and origins on pages without a detail segment", () => {
    expect(buildCrumbs(`/calendar/events/${ID}`, { labels, from: "evil" }).map((c) => c.label)).toEqual([
      "Trang chính",
      "Lịch",
      "LEC — Nhập môn AI",
    ]);
    expect(buildCrumbs("/admin/shifts", { from: "viec" }).map((c) => c.label)).toEqual(["Trang chính", "Phân công ca"]);
    expect(buildCrumbs(`/workshops/${ID}`).at(-1)?.label).toBe("Chi tiết"); // label not registered yet
  });

  it("highlights the origin page in the sidebar only on detail pages opened with a known ?from=", () => {
    expect(originHref(`/calendar/events/${ID}`, "shifts")).toBe("/admin/shifts");
    expect(originHref(`/calendar/events/${ID}/edit`, "duties")).toBe("/duties");
    expect(originHref(`/calendar/events/${ID}`, "dashboard")).toBe("/dashboard");
    expect(originHref(`/calendar/events/${ID}`, "nowhere")).toBeNull();
    expect(originHref(`/calendar/events/${ID}`, null)).toBeNull();
    expect(originHref("/admin/shifts", "viec")).toBeNull();
  });
});
