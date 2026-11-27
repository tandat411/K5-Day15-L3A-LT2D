import type { Metadata } from "next";
import { FutureWork } from "@/components/future-work";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Cá nhân & thông báo" };

export default async function Page() {
  await requireUser();
  return (
    <div className="space-y-6">
      <h1 className="text-primary text-2xl font-semibold">Cá nhân & thông báo</h1>
      <FutureWork
        title="Cá nhân & thông báo"
        milestone="Milestone 6"
        items={[
          "Bật / tắt thông báo theo loại: lớp học, mentor duty, workshop, office hour",
          "Chọn nhắc trước 15 phút / 30 phút / 1 giờ / 1 ngày",
          "Hiện trạng thái quyền thông báo của trình duyệt và cách bật lại",
        ]}
      />
    </div>
  );
}
