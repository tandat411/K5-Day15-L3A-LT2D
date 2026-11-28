import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Metadata } from "next";
import Link from "next/link";
import { Download, GraduationCap, Presentation, ScanText, ShieldCheck, Upload, UserCog, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  CSV_TEMPLATES,
  IMPORT_STATUS_LABEL as STATUS_LABEL,
  isUserTemplate,
  TEMPLATE_HEADER,
  TEMPLATE_INFO,
  TEMPLATE_SPEC,
  type CsvTemplate,
} from "@/lib/csv-import";
import { recentImports } from "@/lib/csv-import-run";
import { modelConfigured } from "@/lib/ai";
import { getAiSettings } from "@/lib/ai-config";
import { modelFor } from "@/lib/ai-settings";
import { formatVnDateTime } from "@/lib/datetime";
import { can } from "@/lib/permissions";
import { requirePagePermission } from "@/lib/session";
import { cn } from "@/lib/utils";
import { ImageForm, UploadForm } from "./import-forms";

export const metadata: Metadata = { title: "Nhập dữ liệu" };

// Cards grouped by WHO the data is for, so the admin finds the right file in one glance.
const GROUPS: { title: string; icon: typeof Users; templates: CsvTemplate[] }[] = [
  { title: "Lịch cho học viên", icon: GraduationCap, templates: ["class_schedule"] },
  { title: "Lịch cho giảng viên / coach", icon: UserCog, templates: ["teaching_schedule"] },
  { title: "Ca cho mentor / lab coach", icon: ShieldCheck, templates: ["mentor_duty", "office_hour"] },
  { title: "Sự kiện chung", icon: Presentation, templates: ["workshop"] },
  { title: "Tài khoản", icon: Users, templates: ["user_accounts"] },
];

export default async function ImportPage({ searchParams }: PageProps<"/admin/import">) {
  const user = await requirePagePermission("csv:import");
  // Account import needs role:assign on top of csv:import.
  const templates = CSV_TEMPLATES.filter((k) => !isUserTemplate(k) || can(user.roles, "role:assign"));
  const wanted = (await searchParams).template;
  const preset = templates.find((k) => k === wanted);
  const [all, ai, recentImages] = await Promise.all([
    recentImports(),
    getAiSettings(),
    db
      .select({
        id: schema.imageDrafts.id,
        createdAt: schema.imageDrafts.createdAt,
        rows: schema.imageDrafts.rows,
        importIds: schema.imageDrafts.importIds,
      })
      .from(schema.imageDrafts)
      .orderBy(desc(schema.imageDrafts.createdAt))
      .limit(5),
  ]);
  const imports = all.filter((i) => templates.includes(i.template));
  const imageReady = ai.imageEnabled && modelConfigured(modelFor("image", ai));
  const templateUrl = (t: CsvTemplate) =>
    isUserTemplate(t) ? "/api/admin/users/template" : `/api/admin/import/template?t=${t}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Nhập dữ liệu từ Excel / CSV</h1>
        <p className="text-muted-foreground text-sm">
          Chọn đúng loại bên dưới, tải file mẫu, điền rồi nhập. Hoặc thả file vào ô tải lên — hệ thống tự nhận diện loại
          theo tên cột. Quy trình: ① Tải file → ② Ghép cột → ③ Xem trước & kiểm lỗi → ④ Nhập phần hợp lệ. Nhập lại cùng
          file không tạo trùng.
        </p>
      </div>

      <section id="upload" className="bg-card scroll-mt-20 space-y-3 rounded-xl border p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <Upload className="text-primary size-4" aria-hidden /> Tải file lên
        </h2>
        <UploadForm
          templates={templates.map((k) => ({ key: k, label: TEMPLATE_SPEC[k].label }))}
          defaultTemplate={preset ?? "auto"}
        />
        {preset && (
          <p className="text-muted-foreground text-xs">
            Đã chọn sẵn: <b>{TEMPLATE_SPEC[preset].label}</b> — {TEMPLATE_INFO[preset].hint}
          </p>
        )}
      </section>

      <section className="bg-card space-y-3 rounded-xl border p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <ScanText className="text-primary size-4" aria-hidden /> Có ảnh lịch mà không có file? Đọc ảnh bằng AI
        </h2>
        <p className="text-muted-foreground text-sm">
          Ảnh chụp thời khoá biểu, lịch office hour, poster workshop, ảnh chụp màn hình… AI đọc ảnh thành bảng (tự phân
          loại lớp học / office hour / workshop / mentor duty, khớp tên người phụ trách). Bạn sửa bảng ngay cạnh ảnh gốc
          rồi mới tạo bản nháp nhập. AI không tự thêm gì vào lịch.
        </p>
        {imageReady ? (
          <ImageForm />
        ) : (
          <p className="bg-muted rounded-lg px-3 py-2 text-sm">
            {ai.imageEnabled
              ? "Chưa có API key — dán key vào MODEL_API_KEY trong .env rồi khởi động lại."
              : "Đọc ảnh đang tắt."}{" "}
            {can(user.roles, "ai:manage") && (
              <Link href="/admin/ai" className="text-primary underline">
                Mở Cài đặt AI
              </Link>
            )}
          </p>
        )}
        {recentImages.length > 0 && (
          <div className="space-y-1 border-t pt-3">
            <p className="text-muted-foreground text-xs font-medium">Ảnh đã đọc gần đây</p>
            <ul className="flex flex-wrap gap-2 text-sm">
              {recentImages.map((d) => (
                <li key={d.id}>
                  <Link href={`/admin/import/anh/${d.id}`} className="hover:bg-muted block rounded-lg border px-3 py-1">
                    {formatVnDateTime(d.createdAt)} · {d.rows.length} dòng
                    {d.importIds?.length ? " · đã tạo bản nháp" : ""}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {GROUPS.map((g) => {
          const ts = g.templates.filter((t) => templates.includes(t));
          if (!ts.length) return null;
          return (
            <div key={g.title} className="bg-card space-y-3 rounded-xl border p-5">
              <h2 className="flex items-center gap-2 font-semibold">
                <span className="bg-secondary text-primary flex size-8 items-center justify-center rounded-lg">
                  <g.icon className="size-4" aria-hidden />
                </span>
                {g.title}
              </h2>
              {ts.map((t) => (
                <div key={t} className={cn("space-y-2", ts.length > 1 && "border-t pt-3 first-of-type:border-0")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{TEMPLATE_SPEC[t].label}</p>
                    <span className="text-muted-foreground text-xs">{TEMPLATE_INFO[t].forWho}</span>
                  </div>
                  <p className="text-muted-foreground text-sm">{TEMPLATE_INFO[t].hint}</p>
                  <p className="text-xs">
                    <span className="text-muted-foreground">Cột bắt buộc: </span>
                    {TEMPLATE_SPEC[t].required.map((f) => TEMPLATE_HEADER[f]).join(", ")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a href={templateUrl(t)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      <Download /> Tải mẫu .xlsx
                    </a>
                    <Link href={`/admin/import?template=${t}#upload`} className={buttonVariants({ size: "sm" })}>
                      <Upload /> Nhập file
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Các lượt gần đây</h2>
        {imports.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
            Chưa có lượt import nào.
          </p>
        ) : (
          <div className="bg-card overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Loại</TableHead>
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
