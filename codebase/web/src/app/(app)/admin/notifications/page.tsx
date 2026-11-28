import type { Metadata } from "next";
import { and, count, desc, eq, gt, isNull } from "drizzle-orm";
import { CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db, schema } from "@/db";
import { formatVnDateTime, hoursAgo } from "@/lib/datetime";
import { REMINDER_INTERVAL_MINUTES } from "@/lib/notifications";
import { pushConfigured } from "@/lib/push";
import { RATE_LIMIT_PER_HOUR, REMINDER_OFFSETS, offsetLabel } from "@/lib/reminders";
import { requirePagePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Thông báo hệ thống" };

function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {ok ? <CheckCircle2 className="text-success-foreground size-4" /> : <XCircle className="text-brand-red size-4" />}{" "}
      {label}
    </li>
  );
}

export default async function AdminNotificationsPage() {
  await requirePagePermission("notification:manage_system");
  const day = hoursAgo(24);
  const clientConfigured = !!(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID &&
    process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY
  );
  const [[devices], [deliveries], latest] = await Promise.all([
    db
      .select({ n: count() })
      .from(schema.notificationSubscriptions)
      .where(isNull(schema.notificationSubscriptions.revokedAt)),
    db
      .select({ n: count() })
      .from(schema.notificationDeliveries)
      .where(gt(schema.notificationDeliveries.createdAt, day)),
    db
      .select({
        at: schema.notificationDeliveries.createdAt,
        offset: schema.notificationDeliveries.offsetMinutes,
        devices: schema.notificationDeliveries.devicesSent,
        user: schema.users.name,
        event: schema.events.title,
      })
      .from(schema.notificationDeliveries)
      .innerJoin(schema.users, eq(schema.notificationDeliveries.userId, schema.users.id))
      .innerJoin(schema.events, eq(schema.notificationDeliveries.eventId, schema.events.id))
      .where(and(gt(schema.notificationDeliveries.createdAt, day)))
      .orderBy(desc(schema.notificationDeliveries.createdAt))
      .limit(20),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-primary text-2xl font-semibold">Thông báo hệ thống</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cấu hình</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              <Status ok={pushConfigured()} label="Server: FIREBASE_SERVICE_ACCOUNT_JSON" />
              <Status ok={clientConfigured} label="Trình duyệt: NEXT_PUBLIC_FIREBASE_* + VAPID key" />
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Luật gửi</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>Job nhắc lịch chạy mỗi {REMINDER_INTERVAL_MINUTES} phút (worker).</p>
            <p>Mốc nhắc: {REMINDER_OFFSETS.map(offsetLabel).join(" · ")} (mỗi người tự chọn).</p>
            <p>Tối đa {RATE_LIMIT_PER_HOUR} thông báo / người / giờ; mỗi (người, sự kiện, mốc) chỉ gửi 1 lần.</p>
            <p>
              {devices.n} thiết bị đang nhận · {deliveries.n} lượt nhắc trong 24 giờ
            </p>
          </CardContent>
        </Card>
      </div>
      <section className="space-y-2">
        <h2 className="font-semibold">Nhắc gần đây (24 giờ)</h2>
        {latest.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
            Chưa gửi nhắc nào.
          </p>
        ) : (
          <div className="bg-card rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lúc</TableHead>
                  <TableHead>Người</TableHead>
                  <TableHead>Sự kiện</TableHead>
                  <TableHead>Mốc</TableHead>
                  <TableHead>Thiết bị</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {latest.map((d, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-xs">{formatVnDateTime(d.at)}</TableCell>
                    <TableCell>{d.user}</TableCell>
                    <TableCell className="max-w-48 truncate">{d.event}</TableCell>
                    <TableCell>{offsetLabel(d.offset)}</TableCell>
                    <TableCell>{d.devices}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
