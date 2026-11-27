import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db, schema } from "@/db";
import { isRoleKey, ROLE_KEYS, type RoleKey } from "@/lib/permissions";
import { requirePagePermission } from "@/lib/session";
import { CreateUserForm, GrantRoleForm, RevokeRoleButton } from "./role-controls";

export const metadata: Metadata = { title: "Người dùng & vai trò" };

const PAGE_SIZE = 20;

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requirePagePermission("user:manage");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const page = Math.max(1, Number(params.page) || 1);

  const where = and(
    isNull(schema.users.deletedAt),
    q ? or(ilike(schema.users.name, `%${q}%`), ilike(schema.users.email, `%${q}%`)) : undefined,
  );
  const [{ total }] = await db.select({ total: count() }).from(schema.users).where(where);
  const users = await db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email })
    .from(schema.users)
    .where(where)
    .orderBy(asc(schema.users.name))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  const roleRows = users.length
    ? await db
        .select({ userId: schema.userRoles.userId, key: schema.roles.key })
        .from(schema.userRoles)
        .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
        .where(
          inArray(
            schema.userRoles.userId,
            users.map((u) => u.id),
          ),
        )
    : [];
  const rolesOf = (userId: string): RoleKey[] =>
    roleRows
      .filter((r) => r.userId === userId)
      .map((r) => r.key)
      .filter(isRoleKey);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Người dùng & vai trò</h1>
        <p className="text-muted-foreground text-sm">Mọi thay đổi vai trò được ghi vào audit log.</p>
      </div>

      <CreateUserForm roleKeys={[...ROLE_KEYS]} />

      <form className="flex gap-2" role="search">
        <Input name="q" defaultValue={q} placeholder="Tìm theo tên hoặc email" aria-label="Tìm người dùng" />
        <button className={buttonVariants({ variant: "outline" })}>Tìm</button>
      </form>

      {users.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
          {q ? `Không có người dùng nào khớp “${q}”.` : "Chưa có người dùng nào."}
        </p>
      ) : (
        <div className="bg-card rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Người dùng</TableHead>
                <TableHead>Vai trò</TableHead>
                <TableHead className="w-56">Cấp thêm</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="font-medium">{u.name}</div>
                    <div className="text-muted-foreground text-xs">{u.email}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {rolesOf(u.id).length === 0 && <Badge variant="outline">chưa có</Badge>}
                      {rolesOf(u.id).map((key) => (
                        <span key={key} className="flex items-center gap-1">
                          <Badge variant={key === "admin" ? "default" : "secondary"}>{key}</Badge>
                          <RevokeRoleButton userId={u.id} roleKey={key} />
                        </span>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <GrantRoleForm userId={u.id} roleKeys={ROLE_KEYS.filter((k) => !rolesOf(u.id).includes(k))} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Phân trang">
          <span className="text-muted-foreground">
            Trang {page}/{pages} · {total} người
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                className={buttonVariants({ variant: "outline", size: "sm" })}
                href={`?q=${encodeURIComponent(q)}&page=${page - 1}`}
              >
                Trước
              </Link>
            )}
            {page < pages && (
              <Link
                className={buttonVariants({ variant: "outline", size: "sm" })}
                href={`?q=${encodeURIComponent(q)}&page=${page + 1}`}
              >
                Sau
              </Link>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
