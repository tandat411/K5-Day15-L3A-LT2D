import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  CSV_TEMPLATES,
  FIELD_LABEL,
  IMPORT_STATUS_LABEL as STATUS_LABEL,
  isUserTemplate,
  TEMPLATE_SPEC,
} from "@/lib/csv-import";
import { recentImports } from "@/lib/csv-import-run";
import { formatVnDateTime } from "@/lib/datetime";
import { can } from "@/lib/permissions";
import { requirePagePermission } from "@/lib/session";
import { UploadForm } from "./import-forms";

export const metadata: Metadata = { title: "Nhập dữ liệu" };

export default async function ImportPage({ searchParams }: PageProps<"/admin/import">) {
  const user = await requirePagePermission("csv:import");
  // Account import needs role:assign on top of csv:import.
  const templates = CSV_TEMPLATES.filter((k) => !isUserTemplate(k) || can(user.roles, "role:assign"));
  const wanted = (await searchParams).template;
  const defaultTemplate = templates.find((k) => k === wanted) ?? "class_schedule";
  const imports = (await recentImports()).filter((i) => templates.includes(i.template));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Nhập dữ liệu từ CSV / Excel</h1>
        <p className="text-muted-foreground text-sm">
          Lịch học, lịch dạy, mentor duty, workshop, office hour và tài khoản người dùng — cùng một quy trình: ① Tải
          file → ② Ghép cột → ③ Xem trước & kiểm lỗi → ④ Nhập phần hợp lệ. Nhập lại cùng file không tạo trùng.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">① Tải file</CardTitle>
          <CardDescription>
            Nhận thẳng file Excel (.xlsx, sheet đầu tiên) hoặc CSV UTF-8. Dòng đầu là tên cột.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <UploadForm
            templates={templates.map((k) => ({ key: k, label: TEMPLATE_SPEC[k].label }))}
            defaultTemplate={defaultTemplate}
          />
          {templates.includes("user_accounts") && (
            <div className="bg-muted/60 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                Tài khoản: mật khẩu mặc định là MSSV (dễ đoán — nên nhắc đổi). Không cấp Admin qua file.
              </span>
              <a href="/api/admin/users/template" className={buttonVariants({ variant: "outline", size: "sm" })}>
                <Download /> File mẫu tài khoản (.xlsx)
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      <details className="bg-card rounded-xl border p-4 text-sm">
        <summary className="cursor-pointer font-medium">Cột của từng mẫu</summary>
        <ul className="mt-2 space-y-2">
          {templates.map((k) => (
            <li key={k}>
              <b>{TEMPLATE_SPEC[k].label}</b> — bắt buộc:{" "}
              {TEMPLATE_SPEC[k].required.map((f) => FIELD_LABEL[f]).join(", ")}
              <span className="text-muted-foreground">
                {" "}
                · tuỳ chọn: {TEMPLATE_SPEC[k].optional.map((f) => FIELD_LABEL[f]).join(", ")}
              </span>
            </li>
          ))}
        </ul>
      </details>

      <section className="space-y-2">
        <h2 className="font-semibold">Các lượt gần đây</h2>
        {imports.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
            Chưa có lượt import nào.
          </p>
        ) : (
          <div className="bg-card rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Mẫu</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Dòng</TableHead>
                  <TableHead>Lúc</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {imports.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell>
                      <Link href={`/admin/import/${i.id}`} className="text-primary underline">
                        {i.fileName}
                      </Link>
                    </TableCell>
                    <TableCell>{TEMPLATE_SPEC[i.template].label}</TableCell>
                    <TableCell>
                      <Badge variant={i.status === "failed" ? "destructive" : "secondary"}>
                        {STATUS_LABEL[i.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {i.totalRows} · ✓ {i.successRows} · ✗ {i.errorRows}
                    </TableCell>
                    <TableCell className="text-xs">{formatVnDateTime(i.createdAt)}</TableCell>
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
