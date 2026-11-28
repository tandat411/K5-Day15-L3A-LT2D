// Account rows for the shared CSV/Excel import (template "user_accounts") — pure validation, no
// database access (unit-tested). Column mapping, preview, error report and history come from the
// common import flow (src/lib/csv-import.ts + csv-import-run.ts); this file only judges each row.
import { z } from "zod";
import { normalizeHeader, type Mapping } from "@/lib/csv-import";
import type { RoleKey } from "@/lib/permissions";

// Columns of the downloadable Excel template (field keys match csv-import FIELDS).
export const USER_IMPORT_COLUMNS = [
  { key: "full_name", title: "Họ và tên", example: "Nguyễn Văn An", note: "Bắt buộc" },
  { key: "email", title: "Email", example: "an.nguyen@vinuni.edu.vn", note: "Bắt buộc, không trùng" },
  { key: "student_code", title: "MSSV", example: "V2025001", note: "Mật khẩu mặc định" },
  { key: "cohort", title: "Khóa", example: "K5", note: "VD: K5" },
  { key: "level", title: "Level", example: "L3", note: "VD: L3" },
  { key: "course_code", title: "Lớp", example: "L3A", note: "Mã lớp đã có trong hệ thống" },
  { key: "role", title: "Vai trò", example: "Sinh viên", note: "Trống = Sinh viên" },
  { key: "password", title: "Mật khẩu", example: "", note: "Trống = dùng MSSV" },
] as const;

// Admin is never granted from a spreadsheet: one wrong cell would hand out full control.
const ROLE_ALIASES: Record<string, Exclude<RoleKey, "admin">> = {
  "sinh vien": "student",
  "hoc vien": "student",
  sv: "student",
  hv: "student",
  student: "student",
  "giang vien": "lecturer",
  gv: "lecturer",
  lecturer: "lecturer",
  mentor: "mentor",
  // "Coach" is the lecturer role (teaches / runs sessions); lab coach is a separate role.
  coach: "lecturer",
  "lab coach": "lab_coach",
  labcoach: "lab_coach",
  "lab-coach": "lab_coach",
  staff: "staff",
  "nhan vien": "staff",
  "tro giang": "staff",
  ta: "staff",
  khach: "guest",
  guest: "guest",
};
// Course membership role that matches an account role (students see class events through it).
export const MEMBER_ROLE: Partial<Record<RoleKey, "student" | "lecturer" | "mentor" | "lab_coach">> = {
  student: "student",
  lecturer: "lecturer",
  mentor: "mentor",
  lab_coach: "lab_coach",
};

// Roles that work with several khoá (staff_cohorts); a student belongs to exactly one khoá.
const TEAM_ROLES: RoleKey[] = ["lecturer", "lab_coach", "mentor", "staff"];

export function parseRoles(value: string): { roles: RoleKey[]; error?: string } {
  if (!value.trim()) return { roles: ["student"] };
  const roles = new Set<RoleKey>();
  for (const part of value.split(/[,;/]+/)) {
    const key = normalizeHeader(part);
    if (!key) continue;
    if (key === "admin" || key === "quan tri" || key === "quan tri vien")
      return { roles: [], error: "Không cấp quyền admin qua file — cấp tay trong trang Người dùng" };
    const role = ROLE_ALIASES[key];
    if (!role) return { roles: [], error: `Vai trò không hợp lệ: “${part.trim()}”` };
    roles.add(role);
  }
  return { roles: roles.size ? [...roles] : ["student"] };
}

const emailSchema = z.string().email();
const codePattern = /^[A-Z0-9._-]{3,30}$/;
const tagPattern = /^[\p{L}\p{N} ._-]{1,20}$/u; // khoá / level: short labels such as "K5", "L3"

export type UserImportRow = {
  rowNumber: number; // 1 = first data row (same convention as the event templates)
  name: string;
  email: string;
  studentCode: string | null;
  cohort: string | null;
  level: string | null;
  courseCode: string | null;
  roles: RoleKey[];
  rolesGiven: boolean; // the "Vai trò" cell was filled (an update only adds roles when it is)
  staffCohorts: string[]; // khoá a coach / lab coach / mentor / staff works with ("K5; K6")
  passwordSource: "file" | "studentCode" | null;
  // new = create the account; update = the email already has an account: only placement is updated
  // (khoá, level, lớp, roles added, MSSV when missing) — never the password or the name.
  status: "new" | "update" | "error";
  errors: { column: string | null; message: string }[];
};
export type ValidatedRow = UserImportRow & { password: string | null; courseId: string | null }; // server only

export type ImportLookups = {
  existingEmails: Set<string>; // lower case
  codeOwner: Map<string, string>; // MSSV (upper case) → email of the account that has it
  courses: Map<string, string>; // course code (upper case) → course id
};

type UserField = "full_name" | "email" | "student_code" | "cohort" | "level" | "course_code" | "role" | "password";

export function validateUserRows(
  rows: Record<string, string>[],
  mapping: Mapping,
  lookups: ImportLookups,
): ValidatedRow[] {
  const seenEmails = new Map<string, number>();
  const seenCodes = new Map<string, number>();
  const out: ValidatedRow[] = [];

  rows.forEach((raw, i) => {
    const get = (f: UserField) => {
      const header = mapping[f];
      return header ? (raw[header] ?? "").trim() : "";
    };
    const rowNumber = i + 1;
    const errors: ValidatedRow["errors"] = [];
    const err = (f: UserField, message: string) => errors.push({ column: mapping[f] ?? f, message });

    const name = get("full_name").replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 120) err("full_name", "Họ tên trống hoặc quá dài");

    const email = get("email").toLowerCase();
    if (!emailSchema.safeParse(email).success) err("email", "Email không hợp lệ");
    else if (seenEmails.has(email)) err("email", `Email trùng với dòng ${seenEmails.get(email)}`);
    else seenEmails.set(email, rowNumber);

    const studentCode = get("student_code").toUpperCase() || null;
    if (studentCode) {
      if (!codePattern.test(studentCode)) err("student_code", "MSSV chỉ gồm chữ, số, . _ - (3–30 ký tự)");
      else if (seenCodes.has(studentCode)) err("student_code", `MSSV trùng với dòng ${seenCodes.get(studentCode)}`);
      else seenCodes.set(studentCode, rowNumber);
      const owner = lookups.codeOwner.get(studentCode);
      if (owner && owner !== email) err("student_code", `MSSV đã thuộc tài khoản ${owner}`);
    }

    const { roles, error: roleError } = parseRoles(get("role"));
    if (roleError) err("role", roleError);
    const team = roles.some((r) => TEAM_ROLES.includes(r));
    const student = roles.includes("student");
    // Khoá: one for a student; coach / lab coach / mentor / staff may list several ("K5; K6").
    const cohortCells = get("cohort")
      .toUpperCase()
      .split(/[;,|/]+/)
      .map((c) => c.trim().replace(/\s+/g, ""))
      .filter(Boolean);
    const badCohort = cohortCells.find((c) => !tagPattern.test(c));
    if (badCohort) err("cohort", `Mã khoá “${badCohort}” không hợp lệ (tối đa 20 ký tự, VD K5)`);
    else if (student && cohortCells.length > 1)
      err("cohort", "Học viên chỉ thuộc 1 khoá — ghi 1 mã (VD K5); khoá tham gia nhiều dành cho đội ngũ");
    const cohort = student ? (cohortCells[0] ?? null) : null;
    const staffCohorts = team ? [...new Set(cohortCells)] : [];
    const level = get("level").toUpperCase() || null;
    if (level && !tagPattern.test(level)) err("level", "Level tối đa 20 ký tự");

    const courseCode = get("course_code").toUpperCase() || null;
    const courseId = courseCode ? (lookups.courses.get(courseCode) ?? null) : null;
    if (courseCode && !courseId) err("course_code", `Lớp “${courseCode}” chưa có trong hệ thống`);

    const exists = lookups.existingEmails.has(email);
    const filePassword = get("password");
    let password: string | null = null;
    let passwordSource: UserImportRow["passwordSource"] = null;
    if (filePassword) {
      if (filePassword.length < 8 || filePassword.length > 128) err("password", "Mật khẩu trong file cần 8–128 ký tự");
      password = filePassword;
      passwordSource = "file";
    } else if (studentCode) {
      password = studentCode;
      passwordSource = "studentCode";
    } else if (!exists) err("student_code", "Cần MSSV hoặc cột Mật khẩu để đặt mật khẩu");
    out.push({
      rowNumber,
      name,
      email,
      studentCode,
      cohort,
      level,
      courseCode,
      roles,
      rolesGiven: !!get("role"),
      staffCohorts,
      passwordSource: exists ? null : passwordSource,
      status: errors.length ? "error" : exists ? "update" : "new",
      errors,
      password,
      courseId,
    });
  });
  return out;
}

// What may leave the server: never the password.
export function toPublicRow(row: ValidatedRow): UserImportRow {
  const { password, courseId, ...rest } = row;
  void password;
  void courseId;
  return rest;
}
