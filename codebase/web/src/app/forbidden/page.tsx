import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Không có quyền" };

export default function ForbiddenPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <ShieldAlert className="text-brand-red size-10" aria-hidden />
      <h1 className="text-primary text-xl font-semibold">Bạn không có quyền xem trang này</h1>
      <p className="text-muted-foreground max-w-sm">Nếu bạn nghĩ đây là nhầm lẫn, hãy liên hệ quản trị viên.</p>
      <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
        Về trang chính
      </Link>
    </main>
  );
}
