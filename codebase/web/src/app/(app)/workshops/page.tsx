import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { CoverImage } from "@/components/cover-image";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatVnRange } from "@/lib/datetime";
import { can } from "@/lib/permissions";
import { seatsLeft } from "@/lib/registration";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { listWorkshops } from "@/lib/workshops";

export const metadata: Metadata = { title: "Workshop" };

export default async function WorkshopsPage({ searchParams }: PageProps<"/workshops">) {
  const user = await requireUser();
  const when = (await searchParams).when === "past" ? "past" : "upcoming";
  const workshops = await listWorkshops(user, when);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-primary text-2xl font-semibold">Workshop</h1>
        {can(user.roles, "workshop:manage") && (
          <Link href="/workshops/new" className={buttonVariants()}>
            <Plus /> Tạo workshop
          </Link>
        )}
      </div>
      <nav className="flex gap-2" aria-label="Lọc workshop">
        {(["upcoming", "past"] as const).map((k) => (
          <Link
            key={k}
            href={k === "upcoming" ? "/workshops" : "/workshops?when=past"}
            aria-current={when === k ? "page" : undefined}
            className={cn(buttonVariants({ variant: when === k ? "default" : "outline", size: "sm" }))}
          >
            {k === "upcoming" ? "Sắp tới" : "Đã qua"}
          </Link>
        ))}
      </nav>

      {workshops.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
          {when === "upcoming" ? "Chưa có workshop nào sắp tới." : "Chưa có workshop nào đã diễn ra."}
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {workshops.map((w) => {
            const left = seatsLeft(w.capacity, w.registeredCount);
            return (
              <li key={w.id}>
                <Link
                  href={`/workshops/${w.id}`}
                  className="bg-card block overflow-hidden rounded-xl border hover:border-primary/40"
                >
                  <CoverImage fileId={w.coverFileId} alt={w.title} />
                  <div className="space-y-1 p-4">
                    <p className="font-semibold">{w.title}</p>
                    <p className="text-muted-foreground text-sm">
                      {formatVnRange(w.startsAt, w.endsAt)}
                      {w.locationCode ? ` · ${w.locationCode}` : w.onlineUrl ? " · online" : ""}
                    </p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {!w.registrationOpen ? (
                        <Badge variant="outline">Đóng đăng ký</Badge>
                      ) : left === null ? (
                        <Badge variant="secondary">Không giới hạn chỗ</Badge>
                      ) : left > 0 ? (
                        <Badge variant="secondary">Còn {left} chỗ</Badge>
                      ) : (
                        <Badge className="bg-brand-red text-white">Hết chỗ · có hàng chờ</Badge>
                      )}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
