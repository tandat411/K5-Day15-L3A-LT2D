import type { Metadata } from "next";
import { FutureWork } from "@/components/future-work";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Lịch" };

export default async function Page() {
  await requireUser();
  return (
    <div className="space-y-6">
      <h1 className="text-primary text-2xl font-semibold">Lịch</h1>
      <FutureWork
        title="Lịch"
        milestone="Milestone 2"
        items={[
          "Lịch ngày / tuần / tháng (FullCalendar), ưu tiên chế độ danh sách trên điện thoại",
          "Lọc theo loại sự kiện, người, khoá học, địa điểm",
          "Chỉ trả sự kiện người xem được phép thấy (canViewEvent ở server)",
          "Trang chi tiết sự kiện và tạo / sửa sự kiện (chỉ admin)",
        ]}
      />
    </div>
  );
}
