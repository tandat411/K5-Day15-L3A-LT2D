import type { Metadata } from "next";
import { FutureWork } from "@/components/future-work";
import { requirePagePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Cài đặt thông báo hệ thống" };

export default async function Page() {
  await requirePagePermission("notification:manage_system");
  return (
    <div className="space-y-6">
      <h1 className="text-primary text-2xl font-semibold">Cài đặt thông báo hệ thống</h1>
      <FutureWork
        title="Cài đặt thông báo hệ thống"
        milestone="Milestone 6"
        items={[
          "Cấu hình Firebase Cloud Messaging",
          "Lịch gửi nhắc, giới hạn tần suất, chống gửi trùng",
          "Xem số thiết bị đã đăng ký",
        ]}
      />
    </div>
  );
}
