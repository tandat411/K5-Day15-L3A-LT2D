import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CalendarSync,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  MapPin,
  MessagesSquare,
  Presentation,
  ShieldCheck,
  Smartphone,
  UserCog,
  Users,
} from "lucide-react";
import { BrandLockup } from "@/components/brand-logo";
import { InstallPrompt } from "@/components/install-prompt";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

// Every claim below maps to a shipped feature (reminders: src/lib/reminders.ts,
// sources: src/lib/integrations, waitlist: src/lib/registration.ts). No invented numbers.

const SOURCES = [
  { icon: FileSpreadsheet, name: "Thời khoá biểu", how: "Admin nhập file CSV" },
  { icon: CalendarSync, name: "Outlook", how: "Đồng bộ mỗi 30 phút" },
  { icon: CalendarDays, name: "Google Calendar", how: "Đồng bộ mỗi 30 phút" },
  { icon: MessagesSquare, name: "Discord", how: "Sự kiện của server" },
];

const FEATURES = [
  {
    icon: CalendarDays,
    title: "Một lịch cho mọi thứ",
    text: "Lịch học, lịch dạy, mentor duty, workshop, office hour — xem theo ngày, tuần hoặc tháng.",
  },
  {
    icon: BellRing,
    title: "Nhắc trước khi vào lớp",
    text: "Tự chọn nhắc trước 15 phút, 30 phút, 1 giờ hoặc 1 ngày. Mỗi lần nhắc chỉ gửi một lần.",
  },
  {
    icon: Presentation,
    title: "Workshop có giữ chỗ",
    text: "Xem ảnh, phòng, mô tả và đăng ký. Hết chỗ thì vào danh sách chờ, có người huỷ là được lên.",
  },
  {
    icon: ShieldCheck,
    title: "Đúng người, đúng lịch",
    text: "Quyền được kiểm tra trên máy chủ: mỗi người chỉ thấy lịch của lớp và vai trò mình.",
  },
  {
    icon: Clock,
    title: "Office hour & mentor duty",
    text: "Biết ai trực, ở phòng nào, giờ nào — không phải hỏi lại trong nhóm chat.",
  },
  {
    icon: Smartphone,
    title: "Dùng như một app",
    text: "Cài lên màn hình chính điện thoại hoặc máy tính, nhận thông báo đẩy.",
  },
];

const STEPS = [
  { icon: KeyRound, title: "Nhận tài khoản", text: "Nhà trường cấp email và mật khẩu — không cần tự đăng ký." },
  {
    icon: BellRing,
    title: "Bật thông báo",
    text: "Chọn mốc nhắc trong trang Cá nhân, cho phép thông báo trên thiết bị.",
  },
  { icon: CalendarDays, title: "Mở lịch là đủ", text: "Lịch từ mọi nguồn đã gom sẵn. Có thay đổi, lịch tự cập nhật." },
];

const ROLES = [
  {
    icon: GraduationCap,
    role: "Sinh viên",
    points: ["Lịch học của lớp mình", "Workshop & office hour", "Nhắc trước giờ học"],
  },
  {
    icon: Users,
    role: "Giảng viên · Mentor · Lab coach",
    points: ["Lịch dạy và lịch trực", "Ai đăng ký workshop", "Đồng bộ Outlook / Google"],
  },
  {
    icon: UserCog,
    role: "Quản trị",
    points: ["Nhập thời khoá biểu CSV", "Phân quyền người dùng", "Theo dõi đồng bộ & thông báo"],
  },
];

// Illustrative preview only (not real data) — rendered as a static picture of the app.
const PREVIEW = [
  {
    time: "08:30",
    end: "10:00",
    title: "Lab: Prompt engineering",
    place: "Phòng B201",
    tone: "bg-ev-class",
    tag: "Lịch học",
  },
  {
    time: "13:30",
    end: "15:00",
    title: "Workshop: Demo sản phẩm AI",
    place: "Hội trường",
    tone: "bg-ev-workshop",
    tag: "Workshop",
  },
  {
    time: "16:00",
    end: "17:00",
    title: "Office hour với mentor",
    place: "Online",
    tone: "bg-ev-office",
    tag: "Office hour",
  },
];

// Animation timing hooks for the classes in globals.css (anim-*, reveal).
const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as React.CSSProperties;
const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

function AppPreview() {
  return (
    <div aria-hidden className="relative isolate mx-auto w-full max-w-md">
      {/* Soft brand glow behind the card */}
      <div className="bg-primary/10 absolute -inset-6 -z-10 rounded-[2.5rem] blur-3xl" />
      <div className="bg-card anim-pop-in rounded-2xl border p-5 shadow-xl shadow-[#35426e]/10" style={delay(250)}>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-muted-foreground text-xs">Hôm nay</p>
            <p className="text-primary font-semibold">3 lịch · bắt đầu lúc 08:30</p>
          </div>
          <span className="bg-secondary text-primary rounded-full px-2.5 py-1 text-xs font-medium">Ngày</span>
        </div>
        <ul className="space-y-2.5">
          {PREVIEW.map((e, i) => (
            <li
              key={e.title}
              className={cn("anim-fade-up flex gap-3 rounded-xl p-3", e.tone)}
              style={delay(550 + i * 150)}
            >
              <div className="w-12 shrink-0 text-xs leading-tight">
                <p className="font-semibold">{e.time}</p>
                <p className="text-muted-foreground">{e.end}</p>
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{e.title}</p>
                <p className="text-muted-foreground flex items-center gap-1 text-xs">
                  <MapPin className="size-3" /> {e.place} · {e.tag}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      {/* Floating reminder, like the push notification the app sends. */}
      {/* Two wrappers so pop-in (once) and float (loop) do not fight over `transform`. */}
      <div className="anim-pop-in absolute -bottom-6 -left-4 w-64 sm:-left-10" style={delay(1150)}>
        <div className="anim-float" style={delay(1800)}>
          <div className="bg-card overflow-hidden rounded-xl border shadow-lg">
            <div className="flex items-start gap-3 p-3">
              <span className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
                <BellRing className="anim-bell size-4" style={delay(1800)} />
              </span>
              <div className="text-xs">
                <p className="font-semibold">Còn 15 phút</p>
                <p className="text-muted-foreground">Lab: Prompt engineering · Phòng B201</p>
              </div>
            </div>
            <div className="bg-brand-red/80 anim-progress h-0.5" style={delay(1800)} />
          </div>
        </div>
      </div>
      <p className="text-muted-foreground mt-10 text-center text-[11px]">Hình minh hoạ giao diện</p>
    </div>
  );
}

function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="reveal mx-auto mb-10 max-w-2xl text-center">
      <p className="text-brand-red mb-2 text-xs font-semibold tracking-widest uppercase">{eyebrow}</p>
      <h2 className="text-primary text-2xl font-semibold sm:text-3xl">{title}</h2>
      {text && <p className="text-muted-foreground mt-3">{text}</p>}
    </div>
  );
}

// Landing: signed-in users go straight to their dashboard.
export default async function LandingPage() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-card/90 sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLockup priority />
          <nav className="flex items-center gap-1 sm:gap-4">
            <a href="#tinh-nang" className="text-muted-foreground hover:text-primary hidden text-sm sm:inline">
              Tính năng
            </a>
            <a href="#vai-tro" className="text-muted-foreground hover:text-primary hidden text-sm sm:inline">
              Vai trò
            </a>
            <Link href="/login" className={buttonVariants({ size: "sm" })}>
              Đăng nhập
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="overflow-hidden">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-2 lg:pt-20">
            <div className="space-y-6">
              <span className="bg-secondary text-primary anim-fade-up inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium">
                <span className="relative flex size-1.5">
                  <span className="bg-brand-red absolute inset-0 rounded-full motion-safe:animate-ping" />
                  <span className="bg-brand-red relative size-1.5 rounded-full" />
                </span>
                Cho sinh viên, giảng viên, mentor và lab coach
              </span>
              <h1
                className="text-primary anim-fade-up text-4xl leading-tight font-bold tracking-tight sm:text-5xl"
                style={delay(100)}
              >
                Mọi lịch học ở{" "}
                <span className="relative isolate inline-block">
                  một nơi.
                  <span
                    aria-hidden
                    className="bg-brand-red/20 anim-draw-x absolute inset-x-0 bottom-1 -z-10 h-3 rounded-sm"
                    style={delay(750)}
                  />
                </span>
                <br />
                <span className="text-foreground">Nhắc bạn trước giờ vào lớp.</span>
              </h1>
              <p className="text-muted-foreground anim-fade-up max-w-lg text-lg" style={delay(200)}>
                Thời khoá biểu, Outlook, Google Calendar và sự kiện Discord gom về một lịch duy nhất — bạn chỉ cần mở
                app, không phải dò từng kênh.
              </p>
              <div className="anim-fade-up flex flex-wrap items-center gap-3" style={delay(300)}>
                <Link
                  href="/login"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "group h-11 px-5 text-sm shadow-md shadow-[#35426e]/20 transition-shadow hover:shadow-lg",
                  )}
                >
                  Đăng nhập{" "}
                  <ArrowRight data-icon="inline-end" className="transition-transform group-hover:translate-x-1" />
                </Link>
                <InstallPrompt />
              </div>
              <p className="text-muted-foreground anim-fade-up text-xs" style={delay(400)}>
                Tài khoản do nhà trường cấp. Chưa có? Liên hệ quản trị viên.
              </p>
            </div>
            <AppPreview />
          </div>
        </section>

        {/* Sources */}
        <section className="bg-card border-y">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <p className="text-muted-foreground mb-6 text-center text-sm">Lịch được gom về từ</p>
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {SOURCES.map(({ icon: Icon, name, how }, i) => (
                <li
                  key={name}
                  className="reveal hover:border-primary/30 flex items-center gap-3 rounded-xl border px-4 py-3 transition-colors"
                  style={stagger(i)}
                >
                  <Icon className="text-primary size-5 shrink-0" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{name}</span>
                    <span className="text-muted-foreground block truncate text-xs">{how}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Features */}
        <section id="tinh-nang" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <SectionHeading
            eyebrow="Tính năng"
            title="Đủ để không bỏ lỡ buổi nào"
            text="Không thêm nhóm chat mới, không thêm bảng tính. Một chỗ xem lịch, một chỗ nhận nhắc."
          />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <li
                key={title}
                style={stagger(i % 3)}
                className="reveal group bg-card hover:border-primary/30 rounded-2xl border p-6 transition-[translate,box-shadow,border-color] duration-300 hover:shadow-lg hover:shadow-[#35426e]/10 motion-safe:hover:-translate-y-1"
              >
                <span className="bg-secondary text-primary group-hover:bg-primary group-hover:text-primary-foreground mb-4 flex size-10 items-center justify-center rounded-xl transition-colors duration-300">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mb-1.5 font-semibold">{title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works */}
        <section className="bg-card border-y">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <SectionHeading eyebrow="Bắt đầu" title="Ba bước để bắt đầu" />
            <ol className="relative grid gap-8 md:grid-cols-3">
              {/* Line joining the three steps (desktop), fades in as it scrolls into view */}
              <div aria-hidden className="absolute top-6 right-[16.7%] left-[16.7%] hidden md:block">
                <div className="reveal border-primary/25 border-t-2 border-dashed" />
              </div>
              {STEPS.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="reveal relative text-center" style={stagger(i)}>
                  <span className="bg-primary text-primary-foreground ring-card mx-auto mb-4 flex size-12 items-center justify-center rounded-full ring-8">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <p className="text-brand-red text-xs font-semibold">Bước {i + 1}</p>
                  <h3 className="mt-1 font-semibold">{title}</h3>
                  <p className="text-muted-foreground mx-auto mt-1.5 max-w-xs text-sm">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Roles */}
        <section id="vai-tro" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <SectionHeading
            eyebrow="Vai trò"
            title="Mỗi người thấy đúng phần của mình"
            text="Một tài khoản có thể có nhiều vai trò — quyền được cộng dồn."
          />
          <ul className="grid gap-4 md:grid-cols-3">
            {ROLES.map(({ icon: Icon, role, points }, i) => (
              <li
                key={role}
                style={stagger(i)}
                className="reveal bg-card hover:border-primary/30 rounded-2xl border p-6 transition-[translate,box-shadow,border-color] duration-300 hover:shadow-lg hover:shadow-[#35426e]/10 motion-safe:hover:-translate-y-1"
              >
                <div className="mb-4 flex items-center gap-3">
                  <Icon className="text-primary size-5" aria-hidden />
                  <h3 className="font-semibold">{role}</h3>
                </div>
                <ul className="space-y-2 text-sm">
                  {points.map((p) => (
                    <li key={p} className="text-muted-foreground flex gap-2">
                      <span className="bg-brand-red mt-2 size-1 shrink-0 rounded-full" aria-hidden />
                      {p}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        {/* Closing CTA */}
        <section className="px-4 pb-20 sm:px-6">
          <div
            className="reveal bg-primary text-primary-foreground mx-auto max-w-6xl rounded-3xl px-6 py-14 text-center sm:px-12"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            <h2 className="text-2xl font-semibold sm:text-3xl">Hôm nay bạn học ở đâu, mấy giờ?</h2>
            <p className="mx-auto mt-3 max-w-md text-white/75">Đăng nhập để xem ngay lịch của bạn.</p>
            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: "lg" }),
                "group text-primary mt-7 h-11 bg-white px-6 text-sm hover:bg-white/90",
              )}
            >
              Đăng nhập <ArrowRight data-icon="inline-end" className="transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-card border-t">
        <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs sm:flex-row sm:px-6">
          <BrandLockup className="scale-90" />
          <p>© VinUniversity · VinUni Schedule</p>
        </div>
      </footer>
    </div>
  );
}
