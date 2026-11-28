import { describe, expect, it } from "vitest";
import {
  ACTIONS,
  can,
  canRemoveRole,
  canViewEvent,
  inEventAudience,
  isRoleKey,
  ROLE_KEYS,
  type RoleKey,
} from "./permissions";

describe("can()", () => {
  it("admin can do every action", () => {
    for (const action of ACTIONS) expect(can(["admin"], action)).toBe(true);
  });

  it("non-admin roles cannot mutate shared data", () => {
    const writes = [
      "event:create",
      "event:update",
      "event:delete",
      "workshop:manage",
      "user:manage",
      "role:assign",
      "csv:import",
      "integration:manage",
      "file:upload",
    ] as const;
    for (const role of ROLE_KEYS.filter((r) => r !== "admin")) {
      for (const action of writes) expect(can([role], action), `${role} ${action}`).toBe(false);
    }
  });

  it("signed-in roles get self-service actions, guest does not", () => {
    for (const role of ["staff", "lecturer", "mentor", "lab_coach", "student"] as RoleKey[]) {
      expect(can([role], "workshop:register")).toBe(true);
      expect(can([role], "notification:self")).toBe(true);
    }
    expect(can(["guest"], "workshop:register")).toBe(false);
  });

  it("no roles means no permissions", () => {
    expect(can([], "event:read")).toBe(false);
  });

  it("multiple roles combine", () => {
    expect(can(["student", "admin"], "role:assign")).toBe(true);
  });
});

describe("canViewEvent()", () => {
  const ctx = (roles: RoleKey[], isAssignee = false, isCourseMember = false) => ({ roles, isAssignee, isCourseMember });

  it("guest sees only public events", () => {
    expect(canViewEvent("public", ctx(["guest"]))).toBe(true);
    expect(canViewEvent("internal", ctx(["guest"]))).toBe(false);
    expect(canViewEvent("assigned", ctx(["guest"], true, true))).toBe(false);
  });

  it("student sees internal events and assigned events of own course only", () => {
    expect(canViewEvent("internal", ctx(["student"]))).toBe(true);
    expect(canViewEvent("assigned", ctx(["student"]))).toBe(false);
    expect(canViewEvent("assigned", ctx(["student"], false, true))).toBe(true);
  });

  it("mentor sees assigned duty only when assigned", () => {
    expect(canViewEvent("assigned", ctx(["mentor"], true))).toBe(true);
    expect(canViewEvent("assigned", ctx(["mentor"]))).toBe(false);
  });

  it("admin and staff see everything", () => {
    expect(canViewEvent("assigned", ctx(["admin"]))).toBe(true);
    expect(canViewEvent("assigned", ctx(["staff"]))).toBe(true);
  });
});

describe("helpers", () => {
  it("isRoleKey rejects unknown and client-invented roles", () => {
    expect(isRoleKey("admin")).toBe(true);
    expect(isRoleKey("superadmin")).toBe(false);
    expect(isRoleKey("")).toBe(false);
  });

  it("last admin cannot lose the admin role", () => {
    expect(canRemoveRole({ roleKey: "admin", adminCount: 1 })).toBe(false);
    expect(canRemoveRole({ roleKey: "admin", adminCount: 2 })).toBe(true);
    expect(canRemoveRole({ roleKey: "student", adminCount: 1 })).toBe(true);
  });
});

describe("inEventAudience (khoá / level)", () => {
  const ev = (cohorts: string[], levels: string[] = []) => ({ cohorts, levels });
  const student = { roles: ["student"] as RoleKey[], cohorts: ["K5"], level: "L3", isAssignee: false };
  const labCoach = { roles: ["lab_coach"] as RoleKey[], cohorts: ["K6"], level: null, isAssignee: false };

  it("empty lists mean everyone", () => {
    expect(inEventAudience(ev([]), student)).toBe(true);
    expect(inEventAudience(ev([]), labCoach)).toBe(true);
  });
  it("students see only their khoá and level", () => {
    expect(inEventAudience(ev(["K5", "K6"]), student)).toBe(true);
    expect(inEventAudience(ev(["K6"]), student)).toBe(false);
    expect(inEventAudience(ev(["K5"], ["L3"]), student)).toBe(true);
    expect(inEventAudience(ev(["K5"], ["L1", "L2"]), student)).toBe(false);
  });
  it("staff follow the khoá they work with; level does not limit them", () => {
    expect(inEventAudience(ev(["K6"], ["L1"]), labCoach)).toBe(true);
    expect(inEventAudience(ev(["K5"]), labCoach)).toBe(false);
  });
  it("admins and assignees always see it", () => {
    expect(inEventAudience(ev(["K9"]), { ...labCoach, roles: ["admin"] })).toBe(true);
    expect(inEventAudience(ev(["K9"]), { ...labCoach, isAssignee: true })).toBe(true);
  });
});
