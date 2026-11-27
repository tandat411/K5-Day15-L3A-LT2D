import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, ExternalLink, MapPin, Pencil, Users } from "lucide-react";
import { z } from "zod";
import { CoverImage } from "@/components/cover-image";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatVnDateTime, formatVnRange } from "@/lib/datetime";
import { can } from "@/lib/permissions";
import { decideRegistration, seatsLeft } from "@/lib/registration";
import { requireUser } from "@/lib/session";
import { getWorkshop, listRegistrations } from "@/lib/workshops";
import { DeleteWorkshopButton, RegisterButtons } from "../workshop-buttons";

export const metadata: Metadata = { title: "Workshop" };

const STATUS_LABEL = { registered: "Đã đăng ký", waitlisted: "Hàng chờ", cancelled: "Đã huỷ" } as const;

export default async function WorkshopDetailPage({ params }: PageProps<"/workshops/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const w = await getWorkshop(user, id);
  if (!w) notFound();

  const manage = can(user.roles, "workshop:manage");
  const registrations = manage ? await listRegistrations(w.id) : [];
  const left = seatsLeft(w.capacity, w.registeredCount);
  const decision = decideRegistration({
    registrationOpen: w.registrationOpen,
    deadline: w.registrationDeadline,
    eventStartsAt: w.startsAt,
    capacity: w.capacity,
    registeredCount: w.registeredCount,
    now: new Date(),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link href="/workshops" className={buttonVariants({ variant: "ghost", size: "sm" })}>
        <ArrowLeft /> Về danh sách
      </Link>
      <article className="bg-card overflow-hidden rounded-xl border">
        <CoverImage fileId={w.coverFileId} alt={w.title} />
        <div className="space-y-3 p-4 text-sm">
          <h1 className="text-primary text-xl font-semibold">{w.title}</h1>
          {w.summary && <p className="text-muted-foreground">{w.summary}</p>}
          <p className="flex items-center gap-2">
            <CalendarClock className="text-muted-foreground size-4" aria-hidden /> {formatVnRange(w.startsAt, w.endsAt)}
          </p>
          {w.locationCode && (
            <p className="flex items-center gap-2">
              <MapPin className="text-muted-foreground size-4" aria-hidden /> {w.locationCode}
            </p>
          )}
          {w.onlineUrl && (
            <p className="flex items-center gap-2">
              <ExternalLink className="text-muted-foreground size-4" aria-hidden />
              <a href={w.onlineUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                Vào buổi online
              </a>
            </p>
          )}
          {w.owners.length > 0 && (
            <p className="flex items-center gap-2">
              <Users className="text-muted-foreground size-4" aria-hidden /> Phụ trách:{" "}
              {w.owners.map((o) => o.name).join(", ")}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{left === null ? "Không giới hạn chỗ" : `Còn ${left}/${w.capacity} chỗ`}</Badge>
            {w.waitlistCount > 0 && <Badge variant="outline">{w.waitlistCount} người chờ</Badge>}
            {w.myStatus && w.myStatus !== "cancelled" && (
              <Badge
                className={
                  w.myStatus === "registered"
                    ? "bg-success text-success-foreground"
                    : "bg-warning text-warning-foreground"
                }
              >
                Bạn: {STATUS_LABEL[w.myStatus]}
              </Badge>
            )}
            {w.registrationDeadline && (
              <span className="text-muted-foreground text-xs">
                Hạn đăng ký: {formatVnDateTime(w.registrationDeadline)}
              </span>
            )}
          </div>
          {w.description && <p className="whitespace-pre-line">{w.description}</p>}
        </div>
      </article>

      {can(user.roles, "workshop:register") && (
        <div className="space-y-1">
          <RegisterButtons id={w.id} myStatus={w.myStatus} canRegister={decision.ok} />
          {!decision.ok && !w.myStatus && <p className="text-muted-foreground text-xs">{decision.reason}</p>}
        </div>
      )}

      {manage && (
        <section className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Link href={`/workshops/${w.id}/edit`} className={buttonVariants({ variant: "outline" })}>
              <Pencil /> Sửa
            </Link>
            <DeleteWorkshopButton id={w.id} />
          </div>
          <h2 className="font-semibold">
            Người đăng ký ({registrations.filter((r) => r.status !== "cancelled").length})
          </h2>
          {registrations.length === 0 ? (
            <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
              Chưa có ai đăng ký.
            </p>
          ) : (
            <div className="bg-card rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Người</TableHead>
                    <TableHead>Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registrations.map((r) => (
                    <TableRow key={r.email}>
                      <TableCell>
                        {r.name} <span className="text-muted-foreground text-xs">{r.email}</span>
                      </TableCell>
                      <TableCell>{STATUS_LABEL[r.status]}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
