import type { Metadata } from "next";
import Link from "next/link";
import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db, schema } from "@/db";
import { formatVnDateTime } from "@/lib/datetime";
import { requirePagePermission } from "@/lib/session";
import { cn } from "@/lib/utils";
import { DeleteMediaButton, UploadMediaForm } from "./media-forms";

export const metadata: Metadata = { title: "Ảnh & file" };

const PURPOSES = [
  "workshop_cover",
  "mentor_avatar",
  "course_image",
  "csv_import",
  "csv_error_report",
  "schedule_image",
] as const;
const PURPOSE_LABEL: Record<(typeof PURPOSES)[number], string> = {
  workshop_cover: "Cover workshop",
  mentor_avatar: "Ảnh mentor / người dùng",
  course_image: "Ảnh khoá học",
  csv_import: "CSV gốc",
  csv_error_report: "CSV lỗi",
  schedule_image: "Ảnh lịch (AI đọc)",
};
const PAGE_SIZE = 20;

export default async function MediaPage({ searchParams }: PageProps<"/admin/media">) {
  await requirePagePermission("file:upload");
  const params = await searchParams;
  const purpose = PURPOSES.find((p) => p === params.purpose);
  const page = Math.max(1, Number(params.page) || 1);

  const where = and(isNull(schema.files.deletedAt), purpose ? eq(schema.files.purpose, purpose) : undefined);
  const [[{ total }], files, courses, people] = await Promise.all([
    db.select({ total: count() }).from(schema.files).where(where),
    db
      .select()
      .from(schema.files)
      .where(where)
      .orderBy(desc(schema.files.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db
      .select({ id: schema.courses.id, code: schema.courses.code, name: schema.courses.name })
      .from(schema.courses)
      .where(isNull(schema.courses.deletedAt)),
    db
      .selectDistinct({ id: schema.users.id, name: schema.users.name })
      .from(schema.users)
      .innerJoin(schema.userRoles, eq(schema.userRoles.userId, schema.users.id))
      .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
      .where(
        and(isNull(schema.users.deletedAt), inArray(schema.roles.key, ["mentor", "lab_coach", "lecturer", "staff"])),
      ),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(purpose ? { purpose } : {}), page: String(p) })}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Ảnh & file</h1>
        <p className="text-muted-foreground text-sm">
          Ảnh lưu trên kho S3 / ./uploads, không lưu trong database. JPG/PNG/WebP ≤ 5 MB.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ảnh khoá học</CardTitle>
          </CardHeader>
          <CardContent>
            <UploadMediaForm
              kind="course_image"
              label="Khoá học"
              targets={courses.map((c) => ({ id: c.id, label: `${c.code} — ${c.name}` }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ảnh mentor / giảng viên</CardTitle>
          </CardHeader>
          <CardContent>
            <UploadMediaForm
              kind="mentor_avatar"
              label="Người"
              targets={people.map((p) => ({ id: p.id, label: p.name }))}
            />
          </CardContent>
        </Card>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Lọc theo loại file">
        <Link
          href="/admin/media"
          className={cn(buttonVariants({ variant: purpose ? "outline" : "default", size: "sm" }))}
        >
          Tất cả
        </Link>
        {PURPOSES.map((p) => (
          <Link
            key={p}
            href={`?purpose=${p}`}
            className={cn(buttonVariants({ variant: purpose === p ? "default" : "outline", size: "sm" }))}
          >
            {PURPOSE_LABEL[p]}
          </Link>
        ))}
      </nav>

      {files.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
          Chưa có file nào.
        </p>
      ) : (
        <div className="bg-card rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>File</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead>Kích thước</TableHead>
                <TableHead>Lúc tải</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {files.map((f) => (
                <TableRow key={f.id}>
                  <TableCell>
                    <a
                      href={`/api/files/${f.id}`}
                      className="text-primary underline"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {f.originalName}
                    </a>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{PURPOSE_LABEL[f.purpose]}</Badge>
                  </TableCell>
                  <TableCell>{(f.sizeBytes / 1024).toFixed(0)} KB</TableCell>
                  <TableCell className="text-xs">{formatVnDateTime(f.createdAt)}</TableCell>
                  <TableCell>
                    <DeleteMediaButton id={f.id} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Phân trang">
          <span className="text-muted-foreground">
            Trang {page}/{pages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={qs(page - 1)}>
                Trước
              </Link>
            )}
            {page < pages && (
              <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={qs(page + 1)}>
                Sau
              </Link>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
