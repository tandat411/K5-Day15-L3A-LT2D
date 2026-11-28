import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Download } from "lucide-react";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  CSV_TEMPLATES,
  FIELD_LABEL,
  IMPORT_STATUS_LABEL as STATUS_LABEL,
  isUserTemplate,
  TEMPLATE_SPEC,
} from "@/lib/csv-import";
import { analyzeImport, importErrors, loadImport } from "@/lib/csv-import-run";
import { formatVnRange } from "@/lib/datetime";
import { can } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { requirePagePermission } from "@/lib/session";
import { AutoRefresh, CommitButton, MappingForm, TemplateSwitch } from "../import-forms";
import { CrumbLabel } from "@/components/breadcrumbs";

export const metadata: Metadata = { title: "Lượt import" };

export default async function ImportDetailPage({ params, searchParams }: PageProps<"/admin/import/[id]">) {
  const user = await requirePagePermission("csv:import");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const loaded = await loadImport(id);
  if (!loaded) notFound();
  const { imp, file } = loaded;
  const forUsers = isUserTemplate(imp.template);
  if (forUsers && !can(user.roles, "role:assign")) redirect("/forbidden");
  const spec = TEMPLATE_SPEC[imp.template];
  const done = imp.status === "completed" || imp.status === "failed";
  const running = imp.status === "importing";

  // Live preview (read-only) while the admin is still mapping / checking.
  const analysis = !done && !running ? await analyzeImport(id) : null;
  const savedErrors = done ? await importErrors(id) : [];
  const sp = await searchParams;
  const fromImage = sp.tu_anh === "1" || /\(đọc từ ảnh\)\.csv$/.test(file?.originalName ?? "");
  const aiNote = typeof sp.ghi_chu === "string" ? sp.ghi_chu.slice(0, 500) : "";

  return (
    <div className="space-y-6">
      <CrumbLabel segment={id} label={file?.originalName ?? "Lượt nhập"} />
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-primary text-xl font-semibold">{file?.originalName}</h1>
        <Badge variant="secondary">{spec.label}</Badge>
        <Badge variant={imp.status === "failed" ? "destructive" : "outline"}>{STATUS_LABEL[imp.status]}</Badge>
      </div>
      <AutoRefresh active={running} />
      {fromImage && !done && (
        <Alert>
          <AlertDescription>
            Bản nháp do AI đọc từ ảnh — so từng dòng với ảnh gốc (ngày, giờ, phòng) trước khi bấm Nhập. Sai thì tải CSV
            về sửa rồi tải lên lại.
            {aiNote && (
              <span className="mt-1 block">
                <b>AI ghi chú:</b> {aiNote}
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {done && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">④ Kết quả</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              Tổng {imp.totalRows} dòng · <b className="text-success-foreground">{imp.successRows} đã nhập</b> ·{" "}
              <b className="text-brand-red">{imp.errorRows} dòng lỗi</b>
            </p>
            {imp.errorFileId && (
              <a href={`/api/files/${imp.errorFileId}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                <Download /> Tải CSV lỗi (kèm lý do)
              </a>
            )}
            <ErrorTable
              rows={savedErrors.map((e) => ({ rowNumber: e.rowNumber, column: e.column, message: e.message }))}
            />
            <p className="text-muted-foreground text-xs">
              {forUsers
                ? "Sửa file rồi tải lên lại: email đã có tài khoản sẽ được bỏ qua, không tạo trùng."
                : "Sửa file rồi tải lên lại: các dòng đã nhập sẽ được cập nhật, không tạo trùng."}
            </p>
            {forUsers && (
              <Link href="/admin/users" className={buttonVariants({ size: "sm" })}>
                Xem danh sách người dùng
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {analysis && !analysis.ok && (
        <Alert variant="destructive">
          <AlertDescription>{analysis.message}</AlertDescription>
        </Alert>
      )}

      {analysis?.ok && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">② Ghép cột</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Detected (or picked) the wrong kind of data? Switch here; columns are matched again. */}
              <TemplateSwitch
                id={id}
                current={imp.template}
                templates={CSV_TEMPLATES.filter((t) => !isUserTemplate(t) || can(user.roles, "role:assign")).map(
                  (t) => ({ key: t, label: TEMPLATE_SPEC[t].label }),
                )}
              />
              <MappingForm
                id={id}
                headers={analysis.headers}
                fields={[...spec.required, ...spec.optional].map((f) => ({
                  key: f,
                  label: FIELD_LABEL[f],
                  required: spec.required.includes(f),
                  current: analysis.mapping[f] ?? "",
                }))}
              />
            </CardContent>
          </Card>

          {analysis.missing.length === 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">③ Xem trước</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <p>
                  {analysis.rows.length} dòng ·{" "}
                  <b>
                    {forUsers
                      ? `${analysis.users.filter((u) => u.status === "new").length} tài khoản mới · ${analysis.users.filter((u) => u.status === "update").length} cập nhật xếp lớp`
                      : `${analysis.valid.length} hợp lệ`}
                  </b>{" "}
                  · <b className="text-brand-red">{new Set(analysis.errors.map((e) => e.rowNumber)).size} dòng lỗi</b>{" "}
                  (dòng lỗi sẽ không được nhập)
                </p>
                {forUsers && analysis.users.length > 0 && (
                  <div className="bg-card overflow-x-auto rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Loại</TableHead>
                          <TableHead>Họ tên · Email</TableHead>
                          <TableHead>MSSV</TableHead>
                          <TableHead>Khóa · Level · Lớp</TableHead>
                          <TableHead>Vai trò</TableHead>
                          <TableHead>Mật khẩu</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analysis.users.slice(0, 50).map((r) => (
                          <TableRow key={r.rowNumber}>
                            <TableCell>{r.rowNumber}</TableCell>
                            <TableCell>
                              <Badge variant={r.status === "new" ? "secondary" : "outline"}>
                                {r.status === "new" ? "Mới" : "Cập nhật"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">{r.name}</div>
                              <div className="text-muted-foreground text-xs">{r.email}</div>
                            </TableCell>
                            <TableCell className="font-mono text-xs">{r.studentCode ?? "—"}</TableCell>
                            <TableCell className="text-xs">
                              {[r.cohort, r.level, r.courseCode].filter(Boolean).join(" · ") ||
                                (r.staffCohorts.length ? `Tham gia ${r.staffCohorts.join(", ")}` : "—")}
                            </TableCell>
                            <TableCell className="text-xs">{r.roles.map(roleLabel).join(", ")}</TableCell>
                            <TableCell className="text-muted-foreground text-xs">
                              {r.status === "update"
                                ? "Giữ nguyên"
                                : r.passwordSource === "file"
                                  ? "Từ file"
                                  : "= MSSV"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                {analysis.users.length > 50 && <p className="text-muted-foreground text-xs">Hiện 50 dòng đầu.</p>}
                {analysis.valid.length > 0 && (
                  <div className="bg-card overflow-x-auto rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Tiêu đề</TableHead>
                          <TableHead>Thời gian</TableHead>
                          <TableHead>Người phụ trách</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analysis.valid.slice(0, 50).map((r) => (
                          <TableRow key={r.rowNumber}>
                            <TableCell>{r.rowNumber}</TableCell>
                            <TableCell>{r.title}</TableCell>
                            <TableCell className="text-xs">{formatVnRange(r.startsAt, r.endsAt)}</TableCell>
                            <TableCell>{r.assigneeIds.length}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                {analysis.valid.length > 50 && <p className="text-muted-foreground text-xs">Hiện 50 dòng đầu.</p>}
                <ErrorTable rows={analysis.errors.slice(0, 200)} />
                {imp.status === "previewed" ? (
                  <CommitButton id={id} validCount={forUsers ? analysis.users.length : analysis.valid.length} />
                ) : (
                  <p className="text-muted-foreground text-xs">
                    Bấm “Kiểm tra & xem trước” để lưu cách ghép cột trước khi nhập.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function ErrorTable({ rows }: { rows: { rowNumber: number; column: string | null; message: string }[] }) {
  if (rows.length === 0) return <p className="text-success-foreground text-sm">Không có lỗi.</p>;
  return (
    <div className="max-h-80 overflow-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Dòng</TableHead>
            <TableHead>Cột</TableHead>
            <TableHead>Lỗi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((e, i) => (
            <TableRow key={i}>
              <TableCell>{e.rowNumber || "—"}</TableCell>
              <TableCell className="text-xs">{e.column ?? "—"}</TableCell>
              <TableCell className="text-xs">{e.message}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
