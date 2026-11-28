// Data Access Layer for "who is calling". Every Server Component, Server Action and
// Route Handler that touches protected data goes through here — roles come from the
// database, never from the client.
import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { loadUser } from "@/lib/user-loader";
import { can, type Action, type RoleKey } from "@/lib/permissions";

export { loadUser };

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null; // avatar, "/api/files/<id>" or null
  roles: RoleKey[];
  cohort: string | null; // a student's khoá
  level: string | null; // a student's level
  cohorts: string[]; // every khoá this person belongs to: own khoá + khoá they work with (staff_cohorts)
};

// cache(): one session lookup per request, even if many components ask.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  return loadUser(session.user.id); // soft-deleted users are treated as signed out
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
