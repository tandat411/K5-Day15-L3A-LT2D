import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, eq, exists, ilike, inArray, isNull, or, type SQL } from "drizzle-orm";
import { FileSpreadsheet, GraduationCap, Layers, Search, UserX, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserAvatar } from "@/components/user-avatar";
import { db, schema } from "@/db";
import { isRoleKey, ROLE_KEYS, type RoleKey } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { requirePagePermission } from "@/lib/session";
import { cn } from "@/lib/utils";
import { CreateUserDialog, EditUserDialog, GrantRoleForm, RevokeRoleButton } from "./role-controls";

export const metadata: Metadata = { title: "Người dùng & vai trò" };

const PAGE_SIZE = 25;
const NONE = "_"; // filter value for "chưa xếp khóa / level"
const u = schema.users;

type Filters = { q: string; cohort: string; level: string; role: string; page: number };

function str(v: string | string[] | undefined, max = 40) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function hrefFor(f: Filters, patch: Partial<Filters>) {
  const next = { ...f, page: 1, ...patch };
  const p = new URLSearchParams();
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

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requirePagePermission("user:manage");
  const sp = await searchParams;
  const f: Filters = {
    q: str(sp.q, 100),
    cohort: str(sp.cohort).toUpperCase(),
    level: str(sp.level).toUpperCase(),
    role: isRoleKey(str(sp.role)) ? str(sp.role) : "",
    page: Math.max(1, Number(sp.page) || 1),
  };

  const where = and(
    isNull(u.deletedAt),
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
      .where(isNull(u.deletedAt))
      .groupBy(u.cohort, u.level)
      .orderBy(asc(u.cohort), asc(u.level)),
    db.select({ all: count() }).from(u).where(isNull(u.deletedAt)),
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
  const filtered = !!(f.q || f.cohort || f.level || f.role);

  const stats = [
    { label: "Tài khoản", value: all, icon: Users },
    { label: "Sinh viên", value: students, icon: GraduationCap },
    { label: "Khóa", value: cohorts.filter(([k]) => k !== NONE).length, icon: Layers },
    { label: "Chưa xếp khóa", value: unplaced, icon: UserX },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">Người dùng & vai trò</h1>
          <p className="text-muted-foreground text-sm">
            Tài khoản theo khóa và level. Mọi thay đổi vai trò được ghi vào audit log.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/import?template=user_accounts" className={buttonVariants({ variant: "outline" })}>
            <FileSpreadsheet /> Nhập từ Excel
          </Link>
          <CreateUserDialog roleKeys={[...ROLE_KEYS]} />
        </div>
      </div>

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
          <form className="flex flex-wrap gap-2" role="search">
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
                    <TableHead>Khóa · Level</TableHead>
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
                          {x.cohort || x.level ? (
                            <div className="flex gap-1">
                              {x.cohort && <Badge variant="outline">{x.cohort}</Badge>}
                              {x.level && <Badge variant="secondary">{x.level}</Badge>}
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
                            <EditUserDialog user={x} />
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
