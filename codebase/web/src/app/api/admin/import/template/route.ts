// Excel template for one import type: header row (titles autoMap recognises) + one invented example
// row + a "Hướng dẫn" sheet. Account template comes from /api/admin/users/template.
import { NextResponse, type NextRequest } from "next/server";
import writeXlsxFile from "write-excel-file/node";
import { CSV_TEMPLATES, FIELD_LABEL, TEMPLATE_HEADER, TEMPLATE_INFO, TEMPLATE_SPEC } from "@/lib/csv-import";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const head = (value: string) => ({ value, fontWeight: "bold" as const, backgroundColor: "#EEF0F5" });

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!can(user.roles, "csv:import")) return NextResponse.json({ error: "Không có quyền" }, { status: 403 });
  const t = request.nextUrl.searchParams.get("t");
  const template = CSV_TEMPLATES.find((x) => x === t);
  if (!template) return NextResponse.json({ error: "Loại mẫu không hợp lệ" }, { status: 400 });
  if (template === "user_accounts") return NextResponse.redirect(new URL("/api/admin/users/template", request.url));

  const spec = TEMPLATE_SPEC[template];
  const info = TEMPLATE_INFO[template];
  const fields = [...spec.required, ...spec.optional];
  const data = [fields.map((f) => head(TEMPLATE_HEADER[f])), fields.map((f) => ({ value: info.example[f] ?? "" }))];
  const guide = [
    [head("Cột"), head("Bắt buộc"), head("Ý nghĩa")],
    ...fields.map((f) => [
      { value: TEMPLATE_HEADER[f] },
      { value: spec.required.includes(f) ? "Có" : "" },
      { value: FIELD_LABEL[f] },
    ]),
    [{ value: "" }, { value: "" }, { value: "" }],
    [{ value: "Dành cho" }, { value: "" }, { value: info.forWho }],
    [{ value: "Ghi chú" }, { value: "" }, { value: info.hint }],
    [{ value: "Ngày" }, { value: "" }, { value: "DD/MM/YYYY hoặc YYYY-MM-DD; giờ HH:MM (giờ Việt Nam)" }],
  ];
  const buffer = await writeXlsxFile([
    { sheet: spec.label.slice(0, 31), data, columns: fields.map(() => ({ width: 24 })) },
    { sheet: "Hướng dẫn", data: guide, columns: [{ width: 24 }, { width: 10 }, { width: 70 }] },
  ]).toBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="mau-${template.replace(/_/g, "-")}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
