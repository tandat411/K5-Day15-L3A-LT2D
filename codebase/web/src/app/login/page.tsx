import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BellRing, CalendarDays, ShieldCheck, Smartphone } from "lucide-react";
import { BrandLockup, BrandLogo } from "@/components/brand-logo";
import { InstallPrompt } from "@/components/install-prompt";
import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập" };

// Only allow redirects to our own paths (prevents open-redirect via ?next=https://evil).
function safeNext(value: string | string[] | undefined): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

const HIGHLIGHTS = [
  {
    icon: CalendarDays,
    title: "Một lịch cho mọi thứ",
    text: "Lịch học, lịch dạy, mentor duty, workshop, office hour.",
  },
  { icon: BellRing, title: "Nhắc đúng lúc", text: "Báo trước 15 phút đến 1 ngày, không gửi trùng." },
  { icon: Smartphone, title: "Dùng như một app", text: "Cài lên màn hình chính điện thoại hoặc máy tính." },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);

  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel — desktop only */}
      <section
        aria-hidden="true"
        className="bg-primary text-primary-foreground relative hidden flex-col justify-between overflow-hidden p-12 lg:flex"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      >
        <div className="flex items-center gap-4">
          {/* The logo is blue/red, so it sits on a white chip over the dark panel. */}
          <span className="rounded-xl bg-white px-4 py-3 shadow-sm">
            <BrandLogo priority className="h-8" />
          </span>
          <span className="text-lg font-semibold tracking-tight">Schedule</span>
        </div>

        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <span className="bg-brand-red inline-block h-1 w-12 rounded-full" />
            <h2 className="text-3xl leading-tight font-semibold">Hôm nay bạn học ở đâu, mấy giờ?</h2>
            <p className="text-white/75">
              Mỗi người chỉ thấy đúng lịch của mình — theo vai trò sinh viên, giảng viên, mentor hay lab coach.
            </p>
          </div>
          <ul className="space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="size-4.5" />
                </span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="text-sm text-white/70">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="flex items-center gap-2 text-xs text-white/60">
          <ShieldCheck className="size-3.5" /> Dữ liệu chỉ hiển thị cho đúng người được phép xem.
        </p>
      </section>

      {/* Form panel */}
      <section className="flex flex-col px-6 py-10 sm:px-10">
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
          <BrandLockup priority className="mb-10 lg:hidden" />

          <h1 className="text-primary text-2xl font-semibold">Đăng nhập</h1>
          <p className="text-muted-foreground mt-1 mb-6 text-sm">
            Đăng nhập bằng email nhà trường cấp. Mật khẩu là mã số sinh viên của bạn.
          </p>

          <LoginForm next={next} />

          <div className="bg-muted text-muted-foreground mt-6 rounded-lg px-4 py-3 text-xs leading-relaxed">
            <span className="text-foreground font-medium">Quên mật khẩu?</span> Liên hệ quản trị viên để được cấp lại.
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/"
              className="text-muted-foreground hover:text-primary text-sm underline-offset-4 hover:underline"
            >
              ← Về trang giới thiệu
            </Link>
            <InstallPrompt />
          </div>
        </div>
        <p className="text-muted-foreground mx-auto mt-10 text-center text-xs">© VinUniversity · VinUni Schedule</p>
      </section>
    </main>
  );
}
