import type { Metadata } from "next";
import { FutureWork } from "@/components/future-work";
import { requirePagePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Tích hợp" };

export default async function Page() {
  await requirePagePermission("integration:manage");
  return (
    <div className="space-y-6">
      <h1 className="text-primary text-2xl font-semibold">Tích hợp</h1>
      <FutureWork
        title="Tích hợp"
        milestone="Milestone 5"
        items={[
          "Kết nối Outlook (Microsoft Graph), Google Calendar, Discord scheduled events qua OAuth",
          "Đồng bộ định kỳ và chạy tay; nhật ký sync_jobs",
          "Xử lý token hết hạn, giới hạn lượt gọi API, thử lại, không tạo trùng",
        ]}
      />
    </div>
  );
}
