import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { can, type RoleKey } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Trang chính" };

type Tile = { href: string; title: string; text: string };

// What each role sees first. Data-backed widgets (next event, today's duty) arrive in Milestone 2.
function tilesFor(roles: RoleKey[]): Tile[] {
  const tiles: Tile[] = [{ href: "/calendar", title: "Lịch của tôi", text: "Xem theo ngày, tuần, tháng." }];
  if (roles.includes("student"))
    tiles.push({ href: "/workshops", title: "Workshop & office hour", text: "Đăng ký workshop, xem giờ office hour." });
  if (roles.includes("lecturer"))
    tiles.push({ href: "/calendar", title: "Lịch dạy", text: "Các buổi dạy, workshop và office hour của bạn." });
  if (roles.includes("mentor") || roles.includes("lab_coach"))
    tiles.push({ href: "/calendar", title: "Ca trực / duty", text: "Mentor duty và workshop được phân công." });
  if (can(roles, "user:manage")) {
    tiles.push(
      {
        href: "/admin/users",
        title: "Người dùng & vai trò",
        text: "Cấp, thu hồi vai trò. Mọi thay đổi được ghi audit log.",
      },
      { href: "/admin/import", title: "Nhập lịch từ CSV", text: "Xem trước, kiểm lỗi từng dòng, nhập một phần." },
    );
  }
  return tiles;
}

export default async function DashboardPage() {
  const user = await requireUser();
  const tiles = tilesFor(user.roles);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Xin chào, {user.name}</h1>
        <p className="text-muted-foreground text-sm">Chọn việc bạn cần làm hôm nay.</p>
      </div>
      {user.roles.length === 1 && user.roles[0] === "guest" && (
        <p className="bg-warning text-warning-foreground rounded-lg px-4 py-3 text-sm">
          Tài khoản chưa được cấp vai trò nên chỉ xem được nội dung công khai. Liên hệ quản trị viên.
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {tiles.map((tile) => (
          <li key={tile.title}>
            <Link href={tile.href} className="block focus-visible:outline-none">
              <Card className="hover:border-primary/40 h-full transition-colors">
                <CardHeader>
                  <CardTitle>{tile.title}</CardTitle>
                  <CardDescription>{tile.text}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
