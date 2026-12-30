import { describe, expect, it } from "vitest";
import {
  formatUniqueId,
  getDashboardPathForRole,
  getDefaultSubjectsForClass,
  hasPermission,
  ID_PREFIX,
  loginIdentifierSchema,
  PERMISSIONS,
} from "../index";

describe("RBAC permissions", () => {
  it("grants admin full control including teacher creation and approval", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.TEACHER_CREATE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.ENROLLMENT_APPROVE_OR_REJECT)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.AUDIT_VIEW)).toBe(true);
  });

  it("forbids teachers from creating teachers or approving enrollments", () => {
    expect(hasPermission("TEACHER", PERMISSIONS.TEACHER_CREATE)).toBe(false);
    expect(hasPermission("TEACHER", PERMISSIONS.TEACHER_APPROVE_OR_REJECT)).toBe(false);
    expect(hasPermission("TEACHER", PERMISSIONS.ENROLLMENT_APPROVE_OR_REJECT)).toBe(false);
    expect(hasPermission("TEACHER", PERMISSIONS.ATTENDANCE_MODIFY)).toBe(false);
    expect(hasPermission("TEACHER", PERMISSIONS.ENROLLMENT_SUBMIT)).toBe(true);
    expect(hasPermission("TEACHER", PERMISSIONS.SESSION_START_END)).toBe(true);
  });

  it("restricts students and parents to self-access and permitted actions", () => {
    for (const role of ["STUDENT", "PARENT"] as const) {
      expect(hasPermission(role, PERMISSIONS.STUDENT_VIEW_SELF)).toBe(true);
      expect(hasPermission(role, PERMISSIONS.PAYMENT_VIEW_OWN)).toBe(true);
      expect(hasPermission(role, PERMISSIONS.COMPLAINT_SUBMIT)).toBe(true);
      expect(hasPermission(role, PERMISSIONS.TEACHER_CREATE)).toBe(false);
      expect(hasPermission(role, PERMISSIONS.SESSION_START_END)).toBe(false);
      expect(hasPermission(role, PERMISSIONS.STUDENT_VIEW_ALL)).toBe(false);
    }
  });

  it("maps role dashboards accurately", () => {
    expect(getDashboardPathForRole("ADMIN")).toBe("/dashboard/admin");
    expect(getDashboardPathForRole("TEACHER")).toBe("/dashboard/teacher");
    expect(getDashboardPathForRole("STUDENT")).toBe("/dashboard/student");
    expect(getDashboardPathForRole("PARENT")).toBe("/dashboard/student");
  });
});

describe("Academic constants and identifier validation", () => {
  it("formats sequential unique IDs", () => {
    expect(formatUniqueId(ID_PREFIX.TEACHER, 1)).toBe("TCH0001");
    expect(formatUniqueId(ID_PREFIX.STUDENT, 42)).toBe("STD0042");
  });

  it("returns exact subject sets for classes 1-10 and 11-12", () => {
    expect(getDefaultSubjectsForClass(8)).toContain("Bengali");
    expect(getDefaultSubjectsForClass(8)).toContain("Hindi");
    expect(getDefaultSubjectsForClass(12)).toEqual([
      "Physics",
      "Chemistry",
      "Mathematics",
      "Biology",
    ]);
  });

  it("validates email and TCH/STD login identifiers", () => {
    expect(loginIdentifierSchema.safeParse({ identifier: "TCH0001" }).success).toBe(true);
    expect(loginIdentifierSchema.safeParse({ identifier: "std0023" }).success).toBe(true);
    expect(loginIdentifierSchema.safeParse({ identifier: "admin@vidyasarthi.in" }).success).toBe(
      true
    );
    expect(loginIdentifierSchema.safeParse({ identifier: "invalid-id" }).success).toBe(false);
  });
});
