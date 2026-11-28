import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatVnDateTime } from "@/lib/datetime";
import { activeDevices, getPreferences } from "@/lib/notifications";
import { can } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { requireUser } from "@/lib/session";
import { AvatarForm } from "./avatar-form";
import { NotificationToggle, PreferencesForm } from "./notification-settings";

export const metadata: Metadata = { title: "Cá nhân" };

export default async function ProfilePage() {
  const user = await requireUser();
  const [prefs, devices] = await Promise.all([getPreferences(user.id), activeDevices(user.id)]);
  const canNotify = can(user.roles, "notification:self");

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-primary text-2xl font-semibold">Cá nhân</h1>
      <Card className="overflow-hidden pt-0">
        <div
          className="bg-primary h-20"
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,0.1) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
          aria-hidden
        />
        <CardContent className="-mt-12 space-y-5">
          <AvatarForm name={user.name} image={user.image} />
          <div className="grid gap-4 border-t pt-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-muted-foreground text-xs">Họ tên</p>
              <p className="font-medium">{user.name}</p>
            </div>
            <div className="min-w-0">
              <p className="text-muted-foreground text-xs">Email</p>
              <p className="truncate font-medium">{user.email}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Vai trò</p>
              <div className="mt-0.5 flex flex-wrap gap-1">
                {user.roles.map((r) => (
                  <Badge key={r} variant="secondary">
                    {roleLabel(r)}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <p className="text-muted-foreground text-xs">
            Họ tên, email và vai trò do quản trị viên quản lý. Cần sửa thì liên hệ quản trị viên.
          </p>
        </CardContent>
      </Card>

      {canNotify ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Thông báo</CardTitle>
            <CardDescription>
              Bạn phải tự bật trên từng thiết bị. Tối đa 10 thông báo mỗi giờ, không gửi trùng.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <NotificationToggle />
            <PreferencesForm prefs={prefs} />
            <div className="text-muted-foreground text-xs">
              {devices.length === 0
                ? "Chưa có thiết bị nào bật thông báo."
                : `${devices.length} thiết bị đang nhận · gần nhất ${formatVnDateTime(devices[0].lastSeenAt)}`}
            </div>
          </CardContent>
        </Card>
      ) : (
        <p className="text-muted-foreground text-sm">Tài khoản khách không nhận thông báo.</p>
      )}
    </div>
  );
}
