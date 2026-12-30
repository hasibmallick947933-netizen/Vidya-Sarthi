export const CLASS_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export type ClassLevel = (typeof CLASS_LEVELS)[number];

export const SUBJECTS_CLASSES_1_TO_10 = [
  "Mathematics",
  "Science",
  "English",
  "Social Studies",
  "Bengali",
  "Hindi",
] as const;

export const SUBJECTS_CLASSES_11_TO_12 = [
  "Physics",
  "Chemistry",
  "Mathematics",
  "Biology",
] as const;

export function getDefaultSubjectsForClass(classLevel: ClassLevel): readonly string[] {
  return classLevel <= 10 ? SUBJECTS_CLASSES_1_TO_10 : SUBJECTS_CLASSES_11_TO_12;
}

export const ID_PREFIX = {
  TEACHER: "TCH",
  STUDENT: "STD",
  ADMIN: "ADM",
} as const;

export function formatUniqueId(prefix: (typeof ID_PREFIX)[keyof typeof ID_PREFIX], sequence: number): string {
  return `${prefix}${String(sequence).padStart(4, "0")}`;
}

export const UNIQUE_LOGIN_ID_REGEX = /^(TCH|STD|ADM)\d{4,}$/i;

export const ENROLLMENT_STATUS = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUS)[number];

export const ATTENDANCE_STATUS = [
  "PRESENT",
  "ABSENT",
  "LATE",
  "EARLY_DEPARTURE",
  "SESSION_INCOMPLETE",
  "PENDING_VERIFICATION",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUS)[number];

export const SESSION_STATUS = ["STARTED", "COMPLETED", "CANCELLED", "FLAGGED"] as const;
export type SessionStatus = (typeof SESSION_STATUS)[number];

export const PAYMENT_STATUS = ["PENDING", "PAID", "OVERDUE", "WAIVED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUS)[number];
