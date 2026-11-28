import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export type AppRole = "admin" | "staff" | "lecturer" | "mentor" | "lab_coach" | "student" | "guest";

export async function getIdentity() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: { roles: { include: { role: true } } },
  });
  if (!user || user.disabledAt) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roles: user.roles.map(({ role }) => role.key as AppRole),
  };
}

export async function requireUser() {
  const identity = await getIdentity();
  if (!identity) redirect("/login");
  return identity;
}

export async function requireRole(...allowed: AppRole[]) {
  const identity = await requireUser();
  if (!identity.roles.some((role) => role === "admin" || allowed.includes(role))) redirect("/dashboard");
  return identity;
}

export function canManageEvents(roles: AppRole[]) {
  return roles.includes("admin") || roles.includes("staff");
}
