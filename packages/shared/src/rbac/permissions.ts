import { UserRole } from "../types/domain";

export const PERMISSIONS = {
  // Teacher management (Admin-only creation & approval)
  TEACHER_CREATE: "teacher:create",
  TEACHER_APPROVE_OR_REJECT: "teacher:approve_or_reject",
  TEACHER_SUSPEND: "teacher:suspend",
  TEACHER_VIEW_ALL: "teacher:view_all",
  TEACHER_EDIT_SELF_PROFILE: "teacher:edit_self_profile",
  TEACHER_EDIT_ANY: "teacher:edit_any",

  // Student & Enrollment
  ENROLLMENT_SUBMIT: "enrollment:submit",
  ENROLLMENT_APPROVE_OR_REJECT: "enrollment:approve_or_reject",
  STUDENT_VIEW_ALL: "student:view_all",
  STUDENT_VIEW_ASSIGNED: "student:view_assigned",
  STUDENT_VIEW_SELF: "student:view_self",

  // Assignments
  ASSIGNMENT_MANAGE: "assignment:manage",

  // Classes & Subjects
  ACADEMICS_MANAGE: "academics:manage",

  // Attendance & Sessions
  SESSION_START_END: "session:start_end",
  ATTENDANCE_VIEW_ALL: "attendance:view_all",
  ATTENDANCE_MODIFY: "attendance:modify",
  ATTENDANCE_VIEW_OWN: "attendance:view_own",

  // Audio Recording & Consent
  RECORDING_CREATE_WITH_CONSENT: "recording:create_with_consent",
  RECORDING_MANAGE_ALL: "recording:manage_all",
  RECORDING_VIEW_PERMITTED: "recording:view_permitted",

  // Fees & Payments
  PAYMENT_MANAGE: "payment:manage",
  PAYMENT_VIEW_OWN: "payment:view_own",

  // Complaints, Notifications, Audit & Analytics
  ANALYTICS_VIEW: "analytics:view",
  AUDIT_VIEW: "audit:view",
  COMPLAINT_SUBMIT: "complaint:submit",
  COMPLAINT_MANAGE: "complaint:manage",
  ACCOUNT_MANAGE: "account:manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

const ROLE_PERMISSION_MAP: Record<UserRole, readonly Permission[]> = {
  ADMIN: ALL_PERMISSIONS,
  TEACHER: [
    PERMISSIONS.TEACHER_EDIT_SELF_PROFILE,
    PERMISSIONS.ENROLLMENT_SUBMIT,
    PERMISSIONS.STUDENT_VIEW_ASSIGNED,
    PERMISSIONS.SESSION_START_END,
    PERMISSIONS.ATTENDANCE_VIEW_OWN,
    PERMISSIONS.RECORDING_CREATE_WITH_CONSENT,
  ],
  STUDENT: [
    PERMISSIONS.STUDENT_VIEW_SELF,
    PERMISSIONS.ATTENDANCE_VIEW_OWN,
    PERMISSIONS.RECORDING_VIEW_PERMITTED,
    PERMISSIONS.PAYMENT_VIEW_OWN,
    PERMISSIONS.COMPLAINT_SUBMIT,
  ],
  PARENT: [
    PERMISSIONS.STUDENT_VIEW_SELF,
    PERMISSIONS.ATTENDANCE_VIEW_OWN,
    PERMISSIONS.RECORDING_VIEW_PERMITTED,
    PERMISSIONS.PAYMENT_VIEW_OWN,
    PERMISSIONS.COMPLAINT_SUBMIT,
  ],
};

export function getPermissionsForRole(role: UserRole): readonly Permission[] {
  return ROLE_PERMISSION_MAP[role];
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSION_MAP[role].includes(permission);
}

export function isAdminRole(role: UserRole): boolean {
  return role === "ADMIN";
}

export function isTeacherRole(role: UserRole): boolean {
  return role === "TEACHER";
}

export function isStudentOrParentRole(role: UserRole): boolean {
  return role === "STUDENT" || role === "PARENT";
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "ADMIN":
      return "/dashboard/admin";
    case "TEACHER":
      return "/dashboard/teacher";
    case "STUDENT":
    case "PARENT":
      return "/dashboard/student";
  }
}
