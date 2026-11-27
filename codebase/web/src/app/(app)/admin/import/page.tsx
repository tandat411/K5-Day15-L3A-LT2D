import type { Metadata } from "next";
import { FutureWork } from "@/components/future-work";
import { requirePagePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Nhập lịch từ CSV" };

export default async function Page() {
  await requirePagePermission("csv:import");
  return (
    <div className="space-y-6">
      <h1 className="text-primary text-2xl font-semibold">Nhập lịch từ CSV</h1>
      <FutureWork
        title="Nhập lịch từ CSV"
        milestone="Milestone 4"
        items={[
          "Chọn mẫu: class_schedule, teaching_schedule, mentor_duty, workshop, office_hour",
          "Ghép cột, xem trước, kiểm lỗi từng dòng (Zod)",
          "Nhập phần hợp lệ, xuất CSV lỗi kèm lý do; chạy nền với file lớn",
          "Chạy lại không tạo trùng (import_key)",
        ]}
      />
    </div>
  );
}
