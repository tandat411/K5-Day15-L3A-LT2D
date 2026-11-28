// Breadcrumbs ("đang ở đâu, từ đâu vào") — pure, unit-tested in breadcrumbs.test.ts.
// The trail follows the URL; a `?from=` on links into a detail page replaces the URL parents with the page
// the person actually came from (e.g. Phân công ca → sự kiện instead of Lịch → sự kiện).

export type Crumb = { label: string; href: string | null }; // href null = current page

const LABEL: Record<string, string> = {
  dashboard: "Trang chính",
  calendar: "Lịch",
  workshops: "Workshop",
  "office-hours": "Office hour",
  duties: "Mentor duty",
  "hoc-truoc": "Học trước",
  lessons: "Bài học trước",
  viec: "Việc của tôi",
  "thong-bao": "Thông báo",
  hoi: "Hỏi lịch",
  profile: "Cá nhân",
  users: "Người dùng & vai trò",
  import: "Nhập Excel / CSV",
  anh: "Bảng đọc từ ảnh",
  media: "Ảnh & file",
  shifts: "Phân công ca",
  notices: "Bảng tin & nhắc việc",
  announcements: "Thông báo theo khoá",
  assistant: "Hỏi lịch — chờ duyệt",
  integrations: "Tích hợp lịch",
  notifications: "Thông báo đẩy",
  ai: "Cài đặt AI",
  new: "Tạo mới",
  edit: "Sửa",
};
// URL segments without a page of their own.
const SKIP = new Set(["admin", "events"]);

// Where a link can say it came from (`?from=`). "dashboard" = straight from Trang chính.
export const FROM: Record<string, Crumb | null> = {
  dashboard: null,
  calendar: { label: "Lịch", href: "/calendar" },
  shifts: { label: "Phân công ca", href: "/admin/shifts" },
  viec: { label: "Việc của tôi", href: "/viec" },
  hoi: { label: "Hỏi lịch", href: "/hoi" },
  "thong-bao": { label: "Thông báo", href: "/thong-bao" },
  workshops: { label: "Workshop", href: "/workshops" },
  "office-hours": { label: "Office hour", href: "/office-hours" },
  duties: { label: "Mentor duty", href: "/duties" },
  "hoc-truoc": { label: "Học trước", href: "/hoc-truoc" },
};

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Sidebar: on a detail page opened with `?from=`, highlight the page the person came from (same rule as
// the breadcrumb), not the URL parent. Returns that page's href, or null to fall back to the URL.
export function originHref(pathname: string, from: string | null | undefined): string | null {
  if (!from || !(from in FROM)) return null;
  if (!pathname.split("/").some((seg) => ID.test(seg))) return null;
  return FROM[from]?.href ?? "/dashboard";
}

export function buildCrumbs(
  pathname: string,
  opts: { labels?: Record<string, string>; from?: string | null } = {},
): Crumb[] {
  const parts = pathname.split("/").filter(Boolean);
  // The dashboard is home; "Hỏi lịch" has its own header (more room for the chat on phones).
  if (parts.length === 0 || (parts.length === 1 && (parts[0] === "dashboard" || parts[0] === "hoi"))) return [];

  // 1. Trail from the URL.
  const trail: (Crumb & { dynamic: boolean })[] = [];
  let path = "";
  for (const seg of parts) {
    path += `/${seg}`;
    if (SKIP.has(seg)) continue;
    const dynamic = ID.test(seg);
    trail.push({ label: dynamic ? (opts.labels?.[seg] ?? "Chi tiết") : (LABEL[seg] ?? seg), href: path, dynamic });
  }

  // 2. Came from somewhere else? Keep the trail from the first detail page on, put the origin before it.
  const origin = opts.from && opts.from in FROM ? opts.from : null;
  const firstDetail = trail.findIndex((c) => c.dynamic);
  let crumbs: Crumb[];
  if (origin && firstDetail >= 0) {
    const tail = trail.slice(firstDetail).map((c) => ({ label: c.label, href: `${c.href}?from=${origin}` }));
    crumbs = [...(FROM[origin] ? [FROM[origin]!] : []), ...tail];
  } else {
    crumbs = trail.map(({ label, href }) => ({ label, href }));
  }

  const out: Crumb[] = [{ label: "Trang chính", href: "/dashboard" }, ...crumbs.filter((c) => c.href !== "/dashboard")];
  out[out.length - 1] = { ...out[out.length - 1], href: null };
  return out;
}
