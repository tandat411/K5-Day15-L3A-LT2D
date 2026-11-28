// "Đội ngũ" tab: coaches, lab coaches, mentors, admins — grouped by role, with the khoá each one works
// with (toggle chips) and a khoá × role coverage table so gaps are visible at a glance.
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/user-avatar";
import { TEAM_GROUPS, type StaffPerson } from "@/lib/cohort-rules";
import { isRoleKey, ROLE_KEYS } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { cn } from "@/lib/utils";
import { EditUserDialog, GrantRoleForm, RevokeRoleButton, type UserOptions } from "./role-controls";
import { StaffCohortToggles } from "./staff-cohorts";

const PER_COHORT_ROLES = ["lecturer", "lab_coach", "mentor"] as const; // coverage table columns
const JOINS_COHORTS = ["lecturer", "lab_coach", "mentor", "staff"]; // may work with several khoá

export function TeamView(props: {
  people: (StaffPerson & {
    image: string | null;
    studentCode: string | null;
    cohort: string | null;
    level: string | null;
    courseId: string | null;
  })[];
  options: UserOptions;
  role: string; // filter: one team role ("" = all)
  cohorts: string[];
  studentsByCohort: Map<string, number>;
  cohort: string; // filter: only people of this khoá ("" = all)
  q: string;
}) {
  const q = props.q.toLowerCase();
  const shown = props.people.filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)) &&
      (!props.cohort || p.cohorts.includes(props.cohort) || p.roles.includes("admin")) &&
      (!props.role || p.roles.includes(props.role)),
  );
  const href = (patch: { role?: string; cohort?: string }) => {
    const q = new URLSearchParams({ view: "team" });
    const role = patch.role ?? props.role;
    const cohort = patch.cohort ?? props.cohort;
    if (role) q.set("role", role);
    if (cohort) q.set("cohort", cohort);
    if (props.q) q.set("q", props.q);
    return `?${q}`;
  };
  const groupOf = (p: StaffPerson) => TEAM_GROUPS.find((g) => p.roles.includes(g.key))?.key;
  const count = (cohort: string, role: string) =>
    props.people.filter((p) => p.roles.includes(role) && p.cohorts.includes(cohort)).length;

  return (
    <div className="space-y-6">
      {/* Coverage: who works with each khoá */}
      <section className="bg-card space-y-3 rounded-xl border p-5">
        <div>
          <h2 className="font-semibold">Phân bổ đội ngũ theo khoá</h2>
          <p className="text-muted-foreground text-xs">
            Coach, lab coach, mentor chỉ tham gia những khoá được gán. Ô đỏ = khoá chưa có ai ở vai trò đó. Bấm tên khoá
            để lọc.
          </p>
        </div>
        {props.cohorts.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Chưa có khoá nào — nhập danh sách học viên (có cột Khóa) trước.
          </p>
        ) : (
          <>
            {/* Phones: one compact card per khoá */}
            <ul className="space-y-2 sm:hidden">
              {props.cohorts.map((c) => (
                <li key={c}>
                  <Link
                    href={href({ cohort: props.cohort === c ? "" : c })}
                    className={cn(
                      "block rounded-lg border px-3 py-2",
                      props.cohort === c ? "border-primary bg-secondary/60" : "hover:bg-muted",
                    )}
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-primary font-medium">Khoá {c}</span>
                      <span className="text-muted-foreground text-xs">
                        {props.studentsByCohort.get(c) ?? 0} học viên
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                      {PER_COHORT_ROLES.map((r) => {
                        const n = count(c, r);
                        return (
                          <span key={r} className={cn(n === 0 && "text-brand-red font-semibold")}>
                            {TEAM_GROUPS.find((g) => g.key === r)?.label}: {n}
                          </span>
                        );
                      })}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-md text-sm">
                <thead>
                  <tr className="text-muted-foreground text-left text-xs">
                    <th className="py-1.5 pr-3 font-medium">Khoá</th>
                    <th className="px-3 py-1.5 text-right font-medium">Học viên</th>
                    {PER_COHORT_ROLES.map((r) => (
                      <th key={r} className="px-3 py-1.5 text-right font-medium">
                        {TEAM_GROUPS.find((g) => g.key === r)?.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {props.cohorts.map((c) => (
                    <tr key={c} className={cn(props.cohort === c && "bg-secondary/60")}>
                      <td className="py-1.5 pr-3">
                        <Link
                          href={href({ cohort: props.cohort === c ? "" : c })}
                          className="text-primary font-medium hover:underline"
                        >
                          Khoá {c}
                        </Link>
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{props.studentsByCohort.get(c) ?? 0}</td>
                      {PER_COHORT_ROLES.map((r) => {
                        const n = count(c, r);
                        return (
                          <td
                            key={r}
                            className={cn(
                              "px-3 py-1.5 text-right tabular-nums",
                              n === 0 && "text-brand-red font-semibold",
                            )}
                          >
                            {n}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <nav className="flex flex-wrap gap-1.5" aria-label="Lọc theo vai trò">
        {[{ key: "", label: "Tất cả" }, ...TEAM_GROUPS].map((g) => {
          const n = g.key ? props.people.filter((p) => p.roles.includes(g.key)).length : props.people.length;
          const active = props.role === g.key;
          return (
            <Link
              key={g.key || "all"}
              href={href({ role: g.key })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
                active ? "border-primary bg-primary text-primary-foreground font-medium" : "hover:bg-muted",
              )}
            >
              {g.label}
              <span className={cn("text-xs tabular-nums", active ? "opacity-80" : "text-muted-foreground")}>{n}</span>
            </Link>
          );
        })}
      </nav>

      <form className="flex flex-wrap gap-2" role="search">
        <input type="hidden" name="view" value="team" />
        {props.role && <input type="hidden" name="role" value={props.role} />}
        {props.cohort && <input type="hidden" name="cohort" value={props.cohort} />}
        <input
          name="q"
          defaultValue={props.q}
          placeholder="Tìm theo tên hoặc email"
          aria-label="Tìm trong đội ngũ"
          className="border-input bg-background h-9 min-w-56 flex-1 rounded-lg border px-3 text-sm"
        />
        {props.cohort && (
          <Link href={href({ cohort: "" })} className="hover:bg-muted flex items-center rounded-lg border px-3 text-sm">
            Khoá {props.cohort} ✕
          </Link>
        )}
      </form>

      {TEAM_GROUPS.map((g) => {
        const list = shown.filter((p) => groupOf(p) === g.key);
        if (!list.length) return null;
        return (
          <section key={g.key} className="space-y-2">
            <h2 className="flex items-baseline gap-2 font-semibold">
              {g.label}
              <span className="text-muted-foreground text-sm font-normal">{list.length}</span>
            </h2>
            <ul className="bg-card divide-y rounded-xl border">
              {list.map((p) => {
                const roles = p.roles.filter(isRoleKey);
                return (
                  <li
                    key={p.id}
                    className="grid gap-3 p-3 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_auto] md:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar name={p.name} image={p.image} />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{p.name}</p>
                        <p className="text-muted-foreground truncate text-xs">{p.email}</p>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap gap-1">
                        {roles.map((key) => (
                          <Badge key={key} variant={key === "admin" ? "default" : "secondary"} className="gap-1 pr-1">
                            {roleLabel(key)}
                            <RevokeRoleButton userId={p.id} roleKey={key} />
                          </Badge>
                        ))}
                      </div>
                      {roles.some((r) => JOINS_COHORTS.includes(r)) ? (
                        <StaffCohortToggles userId={p.id} all={props.cohorts} mine={p.cohorts} />
                      ) : (
                        <p className="text-muted-foreground text-xs">Mọi khoá</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 md:justify-end">
                      <GrantRoleForm userId={p.id} roleKeys={ROLE_KEYS.filter((k) => !roles.includes(k))} />
                      <EditUserDialog
                        user={{
                          id: p.id,
                          name: p.name,
                          email: p.email,
                          studentCode: p.studentCode,
                          cohort: p.cohort,
                          level: p.level,
                          roles: p.roles,
                          courseId: p.courseId,
                          staffCohorts: p.cohorts,
                        }}
                        options={props.options}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {shown.length === 0 && (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
          Không có ai khớp. Cấp vai trò Coach / Lab coach / Mentor cho tài khoản ở tab “Tất cả tài khoản”.
        </p>
      )}
    </div>
  );
}
