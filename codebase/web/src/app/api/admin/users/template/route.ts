// Excel template for bulk account import (admin only).
import { NextResponse } from "next/server";
import writeXlsxFile from "write-excel-file/node";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { USER_IMPORT_COLUMNS } from "@/lib/user-import";

export const dynamic = "force-dynamic";

const bold = (value: string) => ({ value, fontWeight: "bold" as const, backgroundColor: "#EEF0F5" });

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!can(user.roles, "user:manage")) return NextResponse.json({ error: "Không có quyền" }, { status: 403 });

  // Example rows use reserved example data only (no real people).
  const accounts = [
    USER_IMPORT_COLUMNS.map((c) => bold(c.title)),
    USER_IMPORT_COLUMNS.map((c) => ({ value: c.example })),
    ["Trần Thị Bình", "binh.tran@vinuni.edu.vn", "V2025002", "K5", "L3", "L3A", "Sinh viên", ""].map((value) => ({
      value,
    })),
    ["Lê Minh Châu", "chau.le@vinuni.edu.vn", "", "K5", "", "", "Mentor", "MatKhauTam2026"].map((value) => ({ value })),
  ];
  const guide = [
    [bold("Cột"), bold("Ghi chú")],
    ...USER_IMPORT_COLUMNS.map((c) => [{ value: c.title }, { value: c.note }]),
    [{ value: "" }, { value: "" }],
    [
      { value: "Vai trò hợp lệ" },
      { value: "Sinh viên, Giảng viên, Mentor, Lab coach, Staff, Khách (nhiều vai trò: cách nhau dấu phẩy)" },
    ],
    [{ value: "Không hỗ trợ" }, { value: "Admin — cấp tay trong trang Người dùng" }],
    [{ value: "Tối đa" }, { value: "500 dòng mỗi file" }],
  ];

  const buffer = await writeXlsxFile([
    { sheet: "Tài khoản", data: accounts, columns: USER_IMPORT_COLUMNS.map(() => ({ width: 24 })) },
    { sheet: "Hướng dẫn", data: guide, columns: [{ width: 18 }, { width: 70 }] },
  ]).toBuffer();

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="mau-tao-tai-khoan.xlsx"',
      "Cache-Control": "private, no-store",
    },
  });
}
