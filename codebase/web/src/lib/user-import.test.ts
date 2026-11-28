import { describe, expect, it } from "vitest";
import { autoMap, missingRequired } from "./csv-import";
import { parseRoles, toPublicRow, validateUserRows, type ImportLookups } from "./user-import";

const lookups = (): ImportLookups => ({
  existingEmails: new Set(["old@vinuni.edu.vn"]),
  codeOwner: new Map([["V0001", "old@vinuni.edu.vn"]]),
  courses: new Map([["L3A", "course-1"]]),
});
const headers = ["Họ và tên", "Email", "MSSV", "Khoá", "Level", "Lớp", "Vai trò", "Mật khẩu"];
const toRecords = (rows: string[][]) => rows.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])));

describe("user_accounts template in the shared CSV mapping", () => {
  it("maps Vietnamese headers with or without accents, in any order", () => {
    const m = autoMap(["email", "Ho ten", "Mã số sinh viên", "khoa", "LEVEL", "Lop"], "user_accounts");
    expect(m).toEqual({
      email: "email",
      full_name: "Ho ten",
      student_code: "Mã số sinh viên",
      cohort: "khoa",
      level: "LEVEL",
      course_code: "Lop",
    });
    expect(missingRequired(m, "user_accounts")).toEqual([]);
  });
  it("reports missing required columns", () => {
    expect(missingRequired(autoMap(["MSSV", "Khóa"], "user_accounts"), "user_accounts")).toEqual([
      "full_name",
      "email",
    ]);
  });
});

describe("parseRoles", () => {
  it("defaults to student and maps Vietnamese names", () => {
    expect(parseRoles("").roles).toEqual(["student"]);
    expect(parseRoles("Giảng viên, Mentor").roles).toEqual(["lecturer", "mentor"]);
    expect(parseRoles("lab coach").roles).toEqual(["lab_coach"]);
  });
  it("never grants admin from a file", () => {
    expect(parseRoles("Admin").error).toMatch(/admin/i);
    expect(parseRoles("Quản trị viên").error).toMatch(/admin/i);
  });
  it("rejects unknown roles", () => {
    expect(parseRoles("Hiệu trưởng").error).toMatch(/không hợp lệ/);
  });
});

describe("validateUserRows", () => {
  const mapping = autoMap(headers, "user_accounts");
  const run = (rows: string[][]) => validateUserRows(toRecords(rows), mapping, lookups());

  it("accepts a valid row; password defaults to the student code; values normalised", () => {
    const [r] = run([["Nguyễn  Văn An", "AN@VinUni.edu.vn", "v2025001", "k5", "l3", "l3a", "", ""]]);
    expect(r).toMatchObject({
      rowNumber: 1,
      status: "new",
      name: "Nguyễn Văn An",
      email: "an@vinuni.edu.vn",
      studentCode: "V2025001",
      cohort: "K5",
      level: "L3",
      courseId: "course-1",
      roles: ["student"],
      passwordSource: "studentCode",
      password: "V2025001",
    });
  });
  it("existing emails become placement updates (no password needed, none set)", () => {
    const [r] = run([["Cũ", "old@vinuni.edu.vn", "", "K5", "L3", "L3A", "", ""]]);
    expect(r).toMatchObject({
      status: "update",
      cohort: "K5",
      level: "L3",
      courseId: "course-1",
      passwordSource: null,
    });
    expect(r.errors).toEqual([]);
  });
  it("team members may list several khoá; a student only one", () => {
    const [coach, student] = run([
      ["Lab Coach", "lc@x.vn", "LC001", "K5; k6", "", "", "Lab coach", ""],
      ["Học Viên", "hv@x.vn", "HV001", "K5;K6", "", "", "", ""],
    ]);
    expect(coach).toMatchObject({ status: "new", staffCohorts: ["K5", "K6"], cohort: null });
    expect(student.status).toBe("error");
    expect(student.errors[0].message).toMatch(/chỉ thuộc 1 khoá/);
  });
  it("catches duplicates inside the file and MSSV owned by another account", () => {
    const rows = run([
      ["A Một", "a@x.vn", "V1", "", "", "", "", "matkhau123"],
      ["A Hai", "a@x.vn", "V2", "", "", "", "", "matkhau123"],
      ["B Ba", "b@x.vn", "V0001", "", "", "", "", ""],
    ]);
    const msg = (i: number) => rows[i].errors.map((e) => e.message).join(" | ");
    expect(rows[0].status).toBe("error"); // "V1" too short (3–30)
    expect(msg(1)).toMatch(/Email trùng với dòng 1/);
    expect(msg(2)).toMatch(/MSSV đã thuộc tài khoản old@vinuni.edu.vn/);
    expect(rows[2].errors[0].column).toBe("MSSV"); // errors point at the file's own column name
  });
  it("needs a password source and an existing class", () => {
    const [r] = run([["C Bốn", "c@x.vn", "", "", "", "ZZZ", "", ""]]);
    const msg = r.errors.map((e) => e.message).join(" | ");
    expect(msg).toMatch(/Cần MSSV hoặc cột Mật khẩu/);
    expect(msg).toMatch(/Lớp “ZZZ” chưa có/);
  });
  it("never exposes passwords in the public row", () => {
    const [r] = run([["D Năm", "d@x.vn", "V2025009", "", "", "", "", ""]]);
    expect("password" in toPublicRow(r)).toBe(false);
  });
});
