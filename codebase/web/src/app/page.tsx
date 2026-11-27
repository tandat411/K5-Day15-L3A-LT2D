import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Presentation, UserRoundCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { InstallPrompt } from "@/components/install-prompt";
import { getCurrentUser } from "@/lib/session";

// Landing: signed-in users go straight to their dashboard.
export default async function LandingPage() {
  if (await getCurrentUser()) redirect("/dashboard");

  const features = [
    {
      icon: CalendarDays,
      title: "Một lịch cho mọi thứ",
      text: "Lịch học, lịch dạy, mentor duty, office hour trong cùng một chỗ.",
    },
    { icon: Presentation, title: "Workshop", text: "Xem thông tin, ảnh, phòng và đăng ký giữ chỗ." },
    { icon: UserRoundCheck, title: "Đúng người, đúng lịch", text: "Mỗi vai trò chỉ thấy những gì liên quan tới mình." },
  ];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-10 px-6 py-16">
      <div className="space-y-4">
        <p className="text-brand-red text-sm font-semibold tracking-wide uppercase">VinUniversity</p>
        <h1 className="text-primary text-3xl font-bold sm:text-4xl">VinUni Schedule</h1>
        <p className="text-muted-foreground max-w-xl text-lg">
          Lịch học, lịch dạy, mentor duty, workshop và office hour — cài lên màn hình chính như một ứng dụng.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/login" className={buttonVariants({ size: "lg" })}>
            Đăng nhập
          </Link>
          <InstallPrompt />
        </div>
      </div>
      <ul className="grid gap-4 sm:grid-cols-3">
        {features.map(({ icon: Icon, title, text }) => (
          <li key={title} className="bg-card rounded-xl border p-4">
            <Icon className="text-primary mb-2 size-5" aria-hidden />
            <p className="font-medium">{title}</p>
            <p className="text-muted-foreground text-sm">{text}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
