// Permission matrix — pure functions, no I/O, unit-tested in permissions.test.ts.
// MVP rule (from the brief): admin can do everything; every other role is read-only,
// except a few "self-service" actions on the user's own data (register for a workshop,
// change own notification settings). Staff write access is future work.

export const ROLE_KEYS = ["admin", "staff", "lecturer", "mentor", "lab_coach", "student", "guest"] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

export const ACTIONS = [
  "event:read",
  "event:create",
  "event:update",
  "event:delete",
  "workshop:manage",
  "workshop:register",
  "user:read",
  "user:manage",
  "role:assign",
  "csv:import",
  "integration:manage",
  "notification:manage_system",
  "notification:self",
  "file:upload",
  "audit:read",
] as const;
export type Action = (typeof ACTIONS)[number];

const SIGNED_IN_SELF_SERVICE: Action[] = ["event:read", "workshop:register", "notification:self"];

export const PERMISSIONS: Record<RoleKey, readonly Action[]> = {
  admin: ACTIONS,
  staff: [...SIGNED_IN_SELF_SERVICE, "user:read"],
  lecturer: SIGNED_IN_SELF_SERVICE,
  mentor: SIGNED_IN_SELF_SERVICE,
  lab_coach: SIGNED_IN_SELF_SERVICE,
  student: SIGNED_IN_SELF_SERVICE,
  guest: ["event:read"], // public events only, see canViewEvent
};

export function isRoleKey(value: string): value is RoleKey {
  return (ROLE_KEYS as readonly string[]).includes(value);
}

export function can(roles: readonly RoleKey[], action: Action): boolean {
  return roles.some((r) => PERMISSIONS[r].includes(action));
}

export type EventVisibility = "public" | "internal" | "assigned";

export type ViewContext = {
  roles: readonly RoleKey[];
  isAssignee: boolean; // listed in event_assignees for this event
  isCourseMember: boolean; // member of the event's course (class / teaching events)
};

// Who may SEE an event. Checked on the server before returning any event row.
export function canViewEvent(visibility: EventVisibility, ctx: ViewContext): boolean {
  if (ctx.roles.includes("admin") || ctx.roles.includes("staff")) return true;
  if (visibility === "public") return can(ctx.roles, "event:read");
  const signedInMember = ctx.roles.some((r) => r !== "guest");
  if (visibility === "internal") return signedInMember;
  return signedInMember && (ctx.isAssignee || ctx.isCourseMember); // "assigned"
}

// Guard against locking everyone out: the last admin cannot lose the admin role.
export function canRemoveRole(target: { roleKey: RoleKey; adminCount: number }): boolean {
  return !(target.roleKey === "admin" && target.adminCount <= 1);
}
