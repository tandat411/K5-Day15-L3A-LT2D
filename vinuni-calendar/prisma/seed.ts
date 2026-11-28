import { auth } from "../src/lib/auth";
import { db } from "../src/lib/db";

const demoPassword = "Vinuni-demo-2026";
const accounts = [
  { name: "Nguyễn Hà Linh", email: "student@vinuni.edu.vn", role: "student" },
  { name: "Trần Minh Anh", email: "lecturer@vinuni.edu.vn", role: "lecturer" },
  { name: "Lê Hoàng Nam", email: "mentor@vinuni.edu.vn", role: "mentor" },
  { name: "Phạm Ngọc Hà", email: "labcoach@vinuni.edu.vn", role: "lab_coach" },
  { name: "Vũ Khánh An", email: "staff@vinuni.edu.vn", role: "staff" },
  { name: "VinUni Admin", email: "admin@vinuni.edu.vn", role: "admin" },
];
const roleNames: Record<string, string> = { admin: "Quản trị viên", staff: "Điều phối", lecturer: "Giảng viên", mentor: "Mentor", lab_coach: "Lab coach", student: "Sinh viên", guest: "Khách" };
const typeNames: Record<string, string> = { class: "Lớp học", teaching: "Lịch dạy", mentor_duty: "Duty / ca trực", workshop: "Workshop", office_hour: "Office hour" };
const colors: Record<string, string> = { class: "#35426e", teaching: "#695185", mentor_duty: "#58708a", workshop: "#94641b", office_hour: "#27614a" };

async function ensureUser(account: typeof accounts[number]) {
  let user = await db.user.findUnique({ where: { email: account.email } });
  if (!user) {
    try {
      const created = await auth.api.signUpEmail({ body: { name: account.name, email: account.email, password: demoPassword } });
      user = await db.user.findUnique({ where: { id: created.user.id } });
    } catch (error) {
      user = await db.user.findUnique({ where: { email: account.email } });
      if (!user) throw error;
    }
  }
  if (!user) throw new Error(`Could not seed ${account.email}`);
  await db.userRole.deleteMany({ where: { userId: user.id, scopeType: "global", scopeId: "global" } });
  const role = await db.role.upsert({ where: { key: account.role }, create: { key: account.role, name: roleNames[account.role] }, update: { name: roleNames[account.role] } });
  await db.userRole.upsert({ where: { userId_roleId_scopeType_scopeId: { userId: user.id, roleId: role.id, scopeType: "global", scopeId: "global" } }, create: { userId: user.id, roleId: role.id, scopeType: "global", scopeId: "global" }, update: {} });
  return user;
}

async function main() {
  for (const role of Object.keys(roleNames)) await db.role.upsert({ where: { key: role }, create: { key: role, name: roleNames[role] }, update: { name: roleNames[role] } });
  const users = Object.fromEntries(await Promise.all(accounts.map(async (account) => [account.role, await ensureUser(account)])));
  const course = await db.course.upsert({ where: { code: "AI20K-L3A" }, create: { code: "AI20K-L3A", name: "AI20K · Lớp L3A" }, update: {} });
  const room = await db.location.upsert({ where: { name_building: { name: "Tòa nhà chính · D303", building: "A" } }, create: { name: "Tòa nhà chính · D303", building: "A" }, update: {} });
  const todayInVietnam = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const seeds = [
    { key: "class-next", title: "Product Discovery · L3A", type: "class", day: 1, hour: 9, duration: 3, visibility: "assigned", users: ["student"], location: room.name },
    { key: "lecture-next", title: "Studio: Human-centered AI", type: "teaching", day: 1, hour: 14, duration: 2, visibility: "assigned", users: ["lecturer"], location: room.name },
    { key: "office-hour", title: "Office hour · Product Strategy", type: "office_hour", day: 2, hour: 10, duration: 1, visibility: "public", users: ["lecturer"], location: "Learning Commons" },
    { key: "workshop-design", title: "Designing with AI", type: "workshop", day: 4, hour: 15, duration: 2, visibility: "public", users: ["lecturer", "mentor"], location: "Innovation Lab", workshop: true },
    { key: "mentor-duty", title: "Mentor duty · Learning Commons", type: "mentor_duty", day: 3, hour: 17, duration: 2, visibility: "assigned", users: ["mentor"], location: "Learning Commons" },
    { key: "lab-coach-duty", title: "Lab coach duty · AI Lab", type: "mentor_duty", day: 5, hour: 13, duration: 3, visibility: "assigned", users: ["lab_coach"], location: "AI Lab" },
  ];
  for (const item of seeds) {
    const day = new Date(Date.UTC(todayInVietnam.getUTCFullYear(), todayInVietnam.getUTCMonth(), todayInVietnam.getUTCDate() + item.day));
    const dayLabel = `${day.getUTCFullYear()}-${String(day.getUTCMonth() + 1).padStart(2, "0")}-${String(day.getUTCDate()).padStart(2, "0")}`;
    const startsAt = new Date(`${dayLabel}T${String(item.hour).padStart(2, "0")}:00:00+07:00`);
    const endsAt = new Date(startsAt); endsAt.setHours(endsAt.getHours() + item.duration);
    const eventType = await db.eventType.upsert({ where: { key: item.type }, create: { key: item.type, name: typeNames[item.type], color: colors[item.type] }, update: {} });
    const eventLocation = await db.location.upsert({ where: { name_building: { name: item.location, building: item.location === room.name ? "A" : "" } }, create: { name: item.location, building: item.location === room.name ? "A" : "" }, update: {} });
    const event = await db.event.upsert({ where: { source_externalId: { source: "seed", externalId: item.key } }, create: { title: item.title, typeId: eventType.id, startsAt, endsAt, locationId: eventLocation.id, courseId: item.type === "class" ? course.id : null, visibility: item.visibility, source: "seed", externalId: item.key }, update: { title: item.title, startsAt, endsAt, isCancelled: false, deletedAt: null } });
    for (const key of item.users) await db.eventAssignee.upsert({ where: { eventId_userId: { eventId: event.id, userId: users[key].id } }, create: { eventId: event.id, userId: users[key].id }, update: {} });
    if (item.workshop) await db.workshop.upsert({ where: { eventId: event.id }, create: { eventId: event.id, summary: "Một buổi thực hành thiết kế sản phẩm AI có trách nhiệm.", capacity: 36, registrationOpen: true }, update: { summary: "Một buổi thực hành thiết kế sản phẩm AI có trách nhiệm.", capacity: 36, registrationOpen: true } });
  }
  console.log(`Seeded demo accounts (password: ${demoPassword}), roles, course and events.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => db.$disconnect());
