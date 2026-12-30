import {
  AttendanceStatus,
  ClassLevel,
  EnrollmentStatus,
  PaymentStatus,
  SessionStatus,
} from "../constants/academics";

export type UserRole = "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

export type AccountStatus = "PENDING" | "ACTIVE" | "SUSPENDED" | "REJECTED" | "DEACTIVATED";

export type IdentityVerificationStatus = "UNVERIFIED" | "PENDING_REVIEW" | "VERIFIED" | "REJECTED";

export interface AuthenticatedUser {
  id: string;
  firebaseUid: string;
  uniqueLoginId: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  mustChangePassword: boolean;
  lastLoginAt?: string;
}

export interface GeoPoint {
  type: "Point";
  /** [longitude, latitude] */
  coordinates: [number, number];
}

export interface PublicTeacherSummary {
  id: string;
  teacherId: string;
  fullName: string;
  profilePhotoUrl?: string;
  residentialArea: string;
  qualification: string;
  institution: string;
  teachingExperienceYears: number;
  subjects: string[];
  classesTaught: ClassLevel[];
  preferredTeachingLocations: string[];
  expectedMonthlyFee: number;
  identityVerificationStatus: IdentityVerificationStatus;
  availability?: TeacherAvailabilitySlot[];
  availabilitySummary?: string;
  distanceKm?: number;
}

export interface TeacherAvailabilitySlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface TeacherAdminDetail extends PublicTeacherSummary {
  phone: string;
  email: string;
  fullAddress: string;
  dateOfBirth?: string;
  gender?: "FEMALE" | "MALE" | "NON_BINARY" | "PREFER_NOT_TO_SAY";
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  accountStatus: AccountStatus;
  mustChangePassword: boolean;
  availability: TeacherAvailabilitySlot[];
  createdAt: string;
}

export interface AdminOverviewStats {
  totalTeachers: number;
  activeTeachers: number;
  pendingTeachers: number;
  suspendedTeachers: number;
  totalStudents: number;
  activeStudents: number;
  pendingEnrollments: number;
  totalSessions: number;
  activeSessionsCount: number;
  todayAttendanceCount: number;
  attendanceRatePercent: number;
  monthlyRevenue: number;
  outstandingPayments: number;
}

export interface StudentSummary {
  id: string;
  studentId: string;
  fullName: string;
  profilePhotoUrl?: string;
  classLevel: ClassLevel;
  subjects: string[];
  parentName: string;
  residentialArea: string;
  preferredTiming: string;
  status: AccountStatus;
}

export interface EnrollmentRequestDTO {
  id: string;
  studentName: string;
  profilePhotoUrl?: string;
  classLevel: ClassLevel;
  subjects: string[];
  parentName: string;
  parentPhone: string;
  residentialArea: string;
  studentAddress?: string;
  preferredTuitionTiming: string;
  proposedTeacherId: string;
  proposedTeacherName?: string;
  requestSource?: "TEACHER_ENROLLMENT" | "PARENT_DISCOVERY";
  monthlyFee: number;
  notes?: string;
  status: EnrollmentStatus;
  rejectionReason?: string;
  approvedStudentId?: string;
  createdAt: string;
}

export interface AssignmentSummaryDTO {
  id: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  studentName: string;
  classLevel: ClassLevel;
  subjects: string[];
  scheduleSummary: string;
  monthlyFee: number;
  status: "ACTIVE" | "PAUSED" | "ENDED";
  startedAt: string;
}

export interface AssignedStudentDetailDTO {
  studentId: string;
  fullName: string;
  profilePhotoUrl?: string;
  classLevel: ClassLevel;
  subjects: string[];
  parentName: string;
  parentPhone: string;
  residentialArea: string;
  fullAddress: string;
  preferredTuitionTiming: string;
  monthlyFee: number;
  assignmentId: string;
  scheduleSummary: string;
}

export interface StudentSelfPortalDTO {
  student: StudentSummary & {
    parentPhone: string;
    fullAddress: string;
    monthlyFee: number;
  };
  assignedTeacher: {
    teacherId: string;
    fullName: string;
    profilePhotoUrl?: string;
    qualification: string;
    institution: string;
    teachingExperienceYears: number;
    residentialArea: string;
    subjects: string[];
    scheduleSummary: string;
    monthlyFee: number;
  } | null;
}

export interface TuitionSessionSummary {
  id: string;
  teacherId: string;
  teacherName?: string;
  studentId: string;
  studentName?: string;
  status: SessionStatus;
  attendanceStatus: AttendanceStatus;
  startedAt: string;
  endedAt?: string;
  durationMinutes?: number;
  startDistanceMeters: number;
  endDistanceMeters?: number;
  startSelfieUrl: string;
  endSelfieUrl?: string;
  antiAbuseFlags: string[];
}

export interface AttendanceRecordDTO {
  id: string;
  sessionId: string;
  dateKey: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  studentName: string;
  status: AttendanceStatus;
  locationVerified: boolean;
  startedAt: string;
  endedAt?: string;
  totalDurationMinutes: number;
  startPhotoUrl?: string;
  endPhotoUrl?: string;
  startDistanceMeters?: number;
  endDistanceMeters?: number;
  antiAbuseFlags: string[];
  adminAdjusted: boolean;
  adjustmentReason?: string;
}

export interface ConsentRecordDTO {
  id: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  studentName: string;
  teacherConsented: boolean;
  parentGuardianConsented: boolean;
  studentAssented: boolean;
  allowParentPlayback: boolean;
  allPartiesConsented: boolean;
  status: "ACTIVE" | "REVOKED";
  grantedAt?: string;
  revokedAt?: string;
}

export interface RecordingDTO {
  id: string;
  sessionId: string;
  teacherId: string;
  teacherName: string;
  studentId: string;
  studentName: string;
  audioUrl: string;
  durationSeconds: number;
  allowStudentParentAccess: boolean;
  retentionExpiresAt: string;
  createdAt: string;
}

export interface PaymentSummary {
  id: string;
  studentId: string;
  studentName?: string;
  billingMonth: string;
  amount: number;
  status: PaymentStatus;
  provider: "MANUAL" | "RAZORPAY";
  paidAt?: string;
  receiptNumber?: string;
  notes?: string;
}

export interface NotificationDTO {
  id: string;
  title: string;
  body: string;
  category:
    | "ENROLLMENT"
    | "ATTENDANCE"
    | "ASSIGNMENT"
    | "SCHEDULE"
    | "PAYMENT"
    | "COMPLAINT"
    | "SYSTEM";
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface ComplaintDTO {
  id: string;
  raisedByName: string;
  raisedByLoginId: string;
  subject: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED";
  resolutionNotes?: string;
  createdAt: string;
}

export interface AdminAnalyticsDTO {
  attendanceBreakdown: Array<{ status: string; count: number }>;
  monthlyRevenueTrend: Array<{ billingMonth: string; collected: number; pending: number }>;
  openComplaints: number;
  unreadAdminNotifications: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
