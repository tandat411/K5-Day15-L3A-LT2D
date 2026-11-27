import type { Metadata } from "next";
import { FutureWork } from "@/components/future-work";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Workshop" };

export default async function Page() {
  await requireUser();
  return (
    <div className="space-y-6">
      <h1 className="text-primary text-2xl font-semibold">Workshop</h1>
      <FutureWork
        title="Workshop"
        milestone="Milestone 3"
        items={[
          "Danh sách và chi tiết workshop, ảnh cover lưu trên S3 / ./uploads",
          "Đăng ký, kiểm sức chứa, hàng chờ",
          "Admin tạo / sửa workshop và tải ảnh",
        ]}
      />
    </div>
  );
}
