import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { myAssignments, openShifts } from "@/lib/assignments";
import { formatVnDay, formatVnTime } from "@/lib/datetime";
import { SIGNUP_ROLES } from "@/lib/notify-rules";
import { requireUser } from "@/lib/session";
import { TaskBoard, type TaskCard } from "./task-board";

export const metadata: Metadata = { title: "Việc của tôi" };

const WORK_ROLES = ["admin", "staff", "mentor", "lab_coach", "lecturer"];

export default async function TasksPage() {
  const user = await requireUser();
  if (!user.roles.some((r) => WORK_ROLES.includes(r))) redirect("/dashboard");
  const canSignup = user.roles.some((r) => (SIGNUP_ROLES as readonly string[]).includes(r));
  const now = new Date();
  const [mine, open] = await Promise.all([myAssignments(user.id), canSignup ? openShifts(user.id) : []]);

  const card = (r: (typeof mine)[number] | (typeof open)[number]) => ({
    eventId: r.eventId,
    title: r.title,
    typeLabel: r.typeLabel,
    color: r.color,
    day: formatVnDay(r.startsAt),
    time: `${formatVnTime(r.startsAt)}–${formatVnTime(r.endsAt)}`,
    place: r.room ?? (r.onlineUrl ? "Online" : "Chưa có phòng"),
    startsInHours: Math.round((r.startsAt.getTime() - now.getTime()) / 3_600_000),
  });
  const tasks: TaskCard[] = mine.map((r) => ({
    ...card(r),
    id: r.id,
    status: r.status,
    selfSignup: r.selfSignup,
    note: r.note,
    past: r.endsAt < now,
  }));
  const shifts: TaskCard[] = open.map((r) => ({
    ...card(r),
    id: null,
    status: "open",
    selfSignup: false,
    note: null,
    past: false,
    slots: `${r.taken}/${r.signupSlots}`,
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Việc của tôi</h1>
        <p className="text-muted-foreground text-sm">
          Ca do admin giao cho bạn và các ca đang mở đăng ký. Nhận ca hoặc báo bận để admin sắp xếp kịp.
        </p>
      </div>
      <TaskBoard tasks={tasks} shifts={shifts} canSignup={canSignup} />
    </div>
  );
}
