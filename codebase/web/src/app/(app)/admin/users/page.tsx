import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, eq, exists, ilike, inArray, isNull, or, type SQL } from "drizzle-orm";
import { FileSpreadsheet, GraduationCap, Layers, Search, ShieldCheck, UserX, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserAvatar } from "@/components/user-avatar";
import { db, schema } from "@/db";
import { TEAM_GROUPS } from "@/lib/cohort-rules";
import { cohortOptions, staffDirectory } from "@/lib/cohorts";
import { isRoleKey, ROLE_KEYS, type RoleKey } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { requirePagePermission } from "@/lib/session";
import { cn } from "@/lib/utils";
import { CreateUserDialog, EditUserDialog, GrantRoleForm, RevokeRoleButton, type UserOptions } from "./role-controls";
import { TeamView } from "./team-view";

export const metadata: Metadata = { title: "Người dùng & vai trò" };

const PAGE_SIZE = 25;
const NONE = "_"; // filter value for "chưa xếp khóa / level"
const u = schema.users;

// Tabs: students by khoá → level (default) · the team (coach, lab coach, mentor, admin) by khoá · every account.
const VIEWS = [
  { key: "students", label: "Học viên", icon: GraduationCap },
  { key: "team", label: "Đội ngũ", icon: ShieldCheck },
  { key: "all", label: "Tất cả tài khoản", icon: Users },
] as const;
type View = (typeof VIEWS)[number]["key"];

type Filters = { view: View; q: string; cohort: string; level: string; role: string; page: number };

function str(v: string | string[] | undefined, max = 40) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function hrefFor(f: Filters, patch: Partial<Filters>) {
  const next = { ...f, page: 1, ...patch };
  const p = new URLSearchParams();
  if (next.view !== "students") p.set("view", next.view);
  if (next.q) p.set("q", next.q);
  if (next.cohort) p.set("cohort", next.cohort);
  if (next.level) p.set("level", next.level);
  if (next.role) p.set("role", next.role);
  if (next.page > 1) p.set("page", String(next.page));
  const s = p.toString();
  return s ? `?${s}` : "?";
}

function hasRole(key: string): SQL {
  return exists(
    db
      .select({ one: schema.userRoles.id })
      .from(schema.userRoles)
      .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
      .where(and(eq(schema.userRoles.userId, u.id), eq(schema.roles.key, key))),
  );
}

// Lớp of each student + khoá each team member works with, for the edit dialog and the table.
async function placementOf(ids: string[]) {
  if (!ids.length) return { course: new Map<string, string>(), staff: new Map<string, string[]>() };
  const [courses, staff] = await Promise.all([
    db
      .select({ userId: schema.courseMembers.userId, courseId: schema.courseMembers.courseId })
      .from(schema.courseMembers)
      .where(and(inArray(schema.courseMembers.userId, ids), eq(schema.courseMembers.memberRole, "student"))),
    db
      .select({ userId: schema.staffCohorts.userId, cohort: schema.staffCohorts.cohort })
      .from(schema.staffCohorts)
      .where(inArray(schema.staffCohorts.userId, ids)),
  ]);
  const staffMap = new Map<string, string[]>();
  for (const r of staff) staffMap.set(r.userId, [...(staffMap.get(r.userId) ?? []), r.cohort]);
  return { course: new Map(courses.map((c) => [c.userId, c.courseId])), staff: staffMap };
}

async function userOptions(): Promise<UserOptions> {
  const [{ cohorts, levels }, courses] = await Promise.all([
    cohortOptions(),
    db
      .select({ id: schema.courses.id, code: schema.courses.code, name: schema.courses.name })
      .from(schema.courses)
      .where(isNull(schema.courses.deletedAt))
      .orderBy(asc(schema.courses.code)),
  ]);
  return { cohorts, levels, courses };
}

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requirePagePermission("user:manage");
  const sp = await searchParams;
  const view = VIEWS.find((v) => v.key === sp.view)?.key ?? "students";
  const f: Filters = {
    view,
    q: str(sp.q, 100),
    cohort: str(sp.cohort).toUpperCase(),
    level: str(sp.level).toUpperCase(),
    role: isRoleKey(str(sp.role)) ? str(sp.role) : "",
    page: Math.max(1, Number(sp.page) || 1),
  };

  const header = (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">Người dùng & vai trò</h1>
          <p className="text-muted-foreground text-sm">
            Học viên thuộc một khoá (nạp từ Excel). Coach, lab coach, mentor tham gia các khoá được gán. Mọi thay đổi
            ghi vào audit log.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/import?template=user_accounts#upload" className={buttonVariants({ variant: "outline" })}>
            <FileSpreadsheet /> Nhập từ Excel
          </Link>
          <CreateUserDialog roleKeys={[...ROLE_KEYS]} />
        </div>
      </div>
      <nav
        className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 [scrollbar-width:none] md:mx-0 md:px-0"
        aria-label="Nhóm tài khoản"
      >
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={hrefFor({ ...f, cohort: "", level: "", role: "", q: "" }, { view: v.key })}
            aria-current={f.view === v.key ? "page" : undefined}
            className={cn(
              "-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              f.view === v.key
                ? "border-primary text-primary"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            <v.icon className="size-4" aria-hidden /> {v.label}
          </Link>
        ))}
      </nav>
    </>
  );

  if (f.view === "team") {
    const [people, options, perCohort] = await Promise.all([
      staffDirectory(),
      userOptions(),
      db
        .select({ cohort: u.cohort, n: count() })
        .from(u)
        .where(and(isNull(u.deletedAt), hasRole("student")))
        .groupBy(u.cohort),
    ]);
    const extra = people.length
      ? await db
          .select({ id: u.id, image: u.image, studentCode: u.studentCode, cohort: u.cohort, level: u.level })
          .from(u)
          .where(
            inArray(
              u.id,
              people.map((p) => p.id),
            ),
          )
      : [];
    const byId = new Map(extra.map((x) => [x.id, x]));
    const placed = await placementOf(people.map((p) => p.id));
    return (
      <div className="space-y-6">
        {header}
        <TeamView
          people={people.map((p) => ({
            ...p,
            image: byId.get(p.id)?.image ?? null,
            studentCode: byId.get(p.id)?.studentCode ?? null,
            cohort: byId.get(p.id)?.cohort ?? null,
            level: byId.get(p.id)?.level ?? null,
            courseId: placed.course.get(p.id) ?? null,
          }))}
          options={options}
          role={f.role}
          cohorts={options.cohorts}
          studentsByCohort={new Map(perCohort.filter((r) => r.cohort).map((r) => [r.cohort!, r.n]))}
          cohort={f.cohort}
          q={f.q}
        />
      </div>
    );
  }
  const onlyStudents = f.view === "students";

  const where = and(
    isNull(u.deletedAt),
    onlyStudents ? hasRole("student") : undefined,
    f.q ? or(ilike(u.name, `%${f.q}%`), ilike(u.email, `%${f.q}%`), ilike(u.studentCode, `%${f.q}%`)) : undefined,
    f.cohort ? (f.cohort === NONE ? isNull(u.cohort) : eq(u.cohort, f.cohort)) : undefined,
    f.level ? (f.level === NONE ? isNull(u.level) : eq(u.level, f.level)) : undefined,
    f.role ? hasRole(f.role) : undefined,
  );

  const [[{ total }], users, groups, [{ all }], [{ students }]] = await Promise.all([
    db.select({ total: count() }).from(u).where(where),
    db
      .select({
        id: u.id,
        name: u.name,
        email: u.email,
        image: u.image,
        studentCode: u.studentCode,
        cohort: u.cohort,
        level: u.level,
      })
      .from(u)
      .where(where)
      .orderBy(asc(u.cohort), asc(u.level), asc(u.name))
      .limit(PAGE_SIZE)
      .offset((f.page - 1) * PAGE_SIZE),
    // Khóa → level tree with counts (whole directory, independent of the other filters).
    db
      .select({ cohort: u.cohort, level: u.level, n: count() })
      .from(u)
      .where(and(isNull(u.deletedAt), onlyStudents ? hasRole("student") : undefined))
      .groupBy(u.cohort, u.level)
      .orderBy(asc(u.cohort), asc(u.level)),
    db
      .select({ all: count() })
      .from(u)
      .where(and(isNull(u.deletedAt), onlyStudents ? hasRole("student") : undefined)),
    db
      .select({ students: count() })
      .from(u)
      .where(and(isNull(u.deletedAt), hasRole("student"))),
  ]);

  const roleRows = users.length
    ? await db
        .select({ userId: schema.userRoles.userId, key: schema.roles.key })
        .from(schema.userRoles)
        .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
        .where(
          inArray(
            schema.userRoles.userId,
            users.map((x) => x.id),
          ),
        )
    : [];
  const [options, placed] = await Promise.all([userOptions(), placementOf(users.map((x) => x.id))]);
  const courseCode = new Map(options.courses.map((c) => [c.id, c.code]));
  const rolesOf = (userId: string): RoleKey[] =>
    roleRows
      .filter((r) => r.userId === userId)
      .map((r) => r.key)
      .filter(isRoleKey);

  // Group the counts: cohort → { total, levels }
  const tree = new Map<string, { total: number; levels: { level: string; n: number }[] }>();
  for (const g of groups) {
    const key = g.cohort ?? NONE;
    const node = tree.get(key) ?? { total: 0, levels: [] };
    node.total += g.n;
    node.levels.push({ level: g.level ?? NONE, n: g.n });
    tree.set(key, node);
  }
  const cohorts = [...tree.entries()].sort(([a], [b]) => (a === NONE ? 1 : b === NONE ? -1 : a.localeCompare(b)));
  const unplaced = tree.get(NONE)?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const cohortTeam =
    onlyStudents && f.cohort && f.cohort !== NONE
      ? (await staffDirectory()).filter((p) => p.cohorts.includes(f.cohort))
      : [];
  const filtered = !!(f.q || f.cohort || f.level || f.role);

  const stats = [
    { label: onlyStudents ? "Học viên" : "Tài khoản", value: all, icon: Users },
    { label: "Sinh viên", value: students, icon: GraduationCap },
    { label: "Khóa", value: cohorts.filter(([k]) => k !== NONE).length, icon: Layers },
    { label: "Chưa xếp khóa", value: unplaced, icon: UserX },
  ];

  return (
    <div className="space-y-6">
      {header}

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <li key={label} className="bg-card flex items-center gap-3 rounded-xl border p-4">
            <span className="bg-secondary text-primary flex size-10 items-center justify-center rounded-lg">
              <Icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="text-primary block text-2xl leading-none font-semibold tabular-nums">{value}</span>
              <span className="text-muted-foreground text-xs">{label}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Khóa → level */}
        <nav aria-label="Lọc theo khóa và level" className="bg-card h-fit rounded-xl border p-2 lg:sticky lg:top-20">
          <p className="text-muted-foreground px-2 pt-1 pb-2 text-[11px] font-semibold tracking-wider uppercase">
            Khóa · Level
          </p>
          <TreeLink href={hrefFor(f, { cohort: "", level: "" })} active={!f.cohort && !f.level} count={all}>
            Tất cả
          </TreeLink>
          {cohorts.map(([cohort, node]) => (
            <div key={cohort} className="mt-1">
              <TreeLink
                href={hrefFor(f, { cohort, level: "" })}
                active={f.cohort === cohort && !f.level}
                count={node.total}
                strong
              >
                {cohort === NONE ? "Chưa xếp khóa" : `Khóa ${cohort}`}
              </TreeLink>
              {node.levels.length > 1 || node.levels[0]?.level !== NONE ? (
                <div className="ml-3 border-l pl-1">
                  {node.levels.map((l) => (
                    <TreeLink
                      key={l.level}
                      href={hrefFor(f, { cohort, level: l.level })}
                      active={f.cohort === cohort && f.level === l.level}
                      count={l.n}
                    >
                      {l.level === NONE ? "Chưa có level" : l.level}
                    </TreeLink>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </nav>

        <div className="min-w-0 space-y-3">
          {cohortTeam.length > 0 && (
            <div className="bg-secondary/50 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border px-4 py-3 text-sm">
              <span className="font-medium">Đội ngũ khoá {f.cohort}:</span>
              {TEAM_GROUPS.filter((g) => ["lecturer", "lab_coach", "mentor"].includes(g.key)).map((g) => {
                const names = cohortTeam.filter((p) => p.roles.includes(g.key)).map((p) => p.name);
                return (
                  <span key={g.key}>
                    <span className="text-muted-foreground">{g.label}: </span>
                    {names.length ? names.join(", ") : <span className="text-brand-red">chưa có</span>}
                  </span>
                );
              })}
              <Link
                href={`?view=team&cohort=${encodeURIComponent(f.cohort)}`}
                className="text-primary ml-auto text-xs underline"
              >
                Sửa phân bổ
              </Link>
            </div>
          )}
          <form className="flex flex-wrap gap-2" role="search">
            {f.view !== "students" && <input type="hidden" name="view" value={f.view} />}
            {f.cohort && <input type="hidden" name="cohort" value={f.cohort} />}
            {f.level && <input type="hidden" name="level" value={f.level} />}
            <div className="relative min-w-56 flex-1">
              <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" aria-hidden />
              <Input
                name="q"
                defaultValue={f.q}
                placeholder="Tìm theo tên, email hoặc MSSV"
                aria-label="Tìm người dùng"
                className="pl-8"
              />
            </div>
            <select
              hidden={onlyStudents}
              name="role"
              defaultValue={f.role}
              aria-label="Lọc theo vai trò"
              className="border-input bg-background h-8 rounded-lg border px-2 text-sm"
            >
              <option value="">Mọi vai trò</option>
              {ROLE_KEYS.map((k) => (
                <option key={k} value={k}>
                  {roleLabel(k)}
                </option>
              ))}
            </select>
            <button className={buttonVariants({ variant: "outline" })}>Lọc</button>
            {filtered && (
              <Link href="?" className={buttonVariants({ variant: "ghost" })}>
                Bỏ lọc
              </Link>
            )}
          </form>

          <p className="text-muted-foreground text-sm">
            {total} tài khoản
            {f.cohort && ` · ${f.cohort === NONE ? "chưa xếp khóa" : `khóa ${f.cohort}`}`}
            {f.level && ` · ${f.level === NONE ? "chưa có level" : `level ${f.level}`}`}
            {f.role && ` · ${roleLabel(f.role)}`}
          </p>

          {users.length === 0 ? (
            <div className="bg-card rounded-xl border border-dashed p-10 text-center text-sm">
              <p className="font-medium">
                {filtered ? "Không có tài khoản nào khớp bộ lọc." : "Chưa có tài khoản nào."}
              </p>
              <p className="text-muted-foreground mt-1">
                Tạo từng tài khoản, hoặc{" "}
                <Link
                  href="/admin/import?template=user_accounts"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  nhập đồng loạt từ Excel
                </Link>
                .
              </p>
            </div>
          ) : (
            <div className="bg-card overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Người dùng</TableHead>
                    <TableHead>MSSV</TableHead>
                    <TableHead>Khoá · Level · Lớp</TableHead>
                    <TableHead>Vai trò</TableHead>
                    <TableHead className="w-44 text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((x) => {
                    const roles = rolesOf(x.id);
                    return (
                      <TableRow key={x.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <UserAvatar name={x.name} image={x.image} />
                            <div className="min-w-0">
                              <div className="truncate font-medium">{x.name}</div>
                              <div className="text-muted-foreground truncate text-xs">{x.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {x.studentCode ?? <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell>
                          {x.cohort || x.level || placed.course.has(x.id) || placed.staff.has(x.id) ? (
                            <div className="flex flex-wrap gap-1">
                              {x.cohort && <Badge variant="outline">{x.cohort}</Badge>}
                              {x.level && <Badge variant="secondary">{x.level}</Badge>}
                              {placed.course.has(x.id) && (
                                <Badge variant="secondary">Lớp {courseCode.get(placed.course.get(x.id)!)}</Badge>
                              )}
                              {placed.staff.get(x.id)?.map((c) => (
                                <Badge key={c} variant="outline">
                                  Tham gia {c}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">Chưa xếp</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {roles.length === 0 && <Badge variant="outline">Chưa có</Badge>}
                            {roles.map((key) => (
                              <Badge
                                key={key}
                                variant={key === "admin" ? "default" : "secondary"}
                                className={cn("gap-1 pr-1")}
                              >
                                {roleLabel(key)}
                                <RevokeRoleButton userId={x.id} roleKey={key} />
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <GrantRoleForm userId={x.id} roleKeys={ROLE_KEYS.filter((k) => !roles.includes(k))} />
                            <EditUserDialog
                              user={{
                                ...x,
                                roles,
                                courseId: placed.course.get(x.id) ?? null,
                                staffCohorts: placed.staff.get(x.id) ?? [],
                              }}
                              options={options}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {pages > 1 && (
            <nav className="flex items-center justify-between text-sm" aria-label="Phân trang">
              <span className="text-muted-foreground">
                Trang {f.page}/{pages}
              </span>
              <div className="flex gap-2">
                {f.page > 1 && (
                  <Link
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                    href={hrefFor(f, { page: f.page - 1 })}
                  >
                    Trước
                  </Link>
                )}
                {f.page < pages && (
                  <Link
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                    href={hrefFor(f, { page: f.page + 1 })}
                  >
                    Sau
                  </Link>
                )}
              </div>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}

function TreeLink(props: {
  href: string;
  active: boolean;
  count: number;
  strong?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={props.href}
      aria-current={props.active ? "page" : undefined}
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors",
        props.active ? "bg-secondary text-primary font-medium" : "hover:bg-muted text-foreground",
        props.strong && "font-medium",
      )}
    >
      <span className="truncate">{props.children}</span>
      <span className="text-muted-foreground text-xs tabular-nums">{props.count}</span>
    </Link>
  );
}
