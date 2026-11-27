// Data Access Layer for "who is calling". Every Server Component, Server Action and
// Route Handler that touches protected data goes through here — roles come from the
// database, never from the client.
import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { can, isRoleKey, type Action, type RoleKey } from "@/lib/permissions";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null; // avatar, "/api/files/<id>" or null
  roles: RoleKey[];
};

// cache(): one session lookup per request, even if many components ask.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const [user] = await db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, image: schema.users.image })
    .from(schema.users)
    .where(and(eq(schema.users.id, session.user.id), isNull(schema.users.deletedAt)))
    .limit(1);
  if (!user) return null; // soft-deleted users are treated as signed out

  const rows = await db
    .select({ key: schema.roles.key })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(eq(schema.userRoles.userId, user.id));

  const roles = rows.map((r) => r.key).filter(isRoleKey);
  return { ...user, roles: roles.length > 0 ? roles : ["guest"] };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export class ForbiddenError extends Error {
  constructor(action: Action) {
    super(`Bạn không có quyền thực hiện: ${action}`);
    this.name = "ForbiddenError";
  }
}

// Use in Server Actions / Route Handlers: throws instead of rendering.
export async function requirePermission(action: Action): Promise<CurrentUser> {
  const user = await requireUser();
  if (!can(user.roles, action)) throw new ForbiddenError(action);
  return user;
}

// Use in pages: sends the user to a friendly 403 page instead of throwing.
export async function requirePagePermission(action: Action): Promise<CurrentUser> {
  const user = await requireUser();
  if (!can(user.roles, action)) redirect("/forbidden");
  return user;
}
