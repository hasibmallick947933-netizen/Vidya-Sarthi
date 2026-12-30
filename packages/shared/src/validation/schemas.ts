import { z } from "zod";
import { CLASS_LEVELS, UNIQUE_LOGIN_ID_REGEX } from "../constants/academics";

export const loginIdentifierSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Enter your email address or unique ID (e.g., TCH0001 or STD0001).")
    .max(120, "Identifier is too long.")
    .refine(
      (val) => z.string().email().safeParse(val).success || UNIQUE_LOGIN_ID_REGEX.test(val),
      "Enter a valid email address or a Vidya Sarthi ID such as TCH0001 or STD0001."
    ),
});

export const forgotPasswordRequestSchema = z.object({
  identifier: loginIdentifierSchema.shape.identifier,
});

export const changePasswordAuditSchema = z.object({
  confirmed: z.literal(true),
});

export const createTeacherSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(20),
  dateOfBirth: z.string().optional(),
  gender: z.enum(["FEMALE", "MALE", "NON_BINARY", "PREFER_NOT_TO_SAY"]).optional(),
  residentialArea: z.string().trim().min(2).max(120),
  fullAddress: z.string().trim().min(5).max(300),
  qualification: z.string().trim().min(2).max(150),
  institution: z.string().trim().min(2).max(150),
  teachingExperienceYears: z.number().min(0).max(60),
  subjects: z.array(z.string().trim().min(1)).min(1),
  classesTaught: z
    .array(z.number().int().refine((n) => (CLASS_LEVELS as readonly number[]).includes(n)))
    .min(1),
  preferredTeachingLocations: z.array(z.string().trim().min(2)).min(1),
  expectedMonthlyFee: z.number().min(0),
  profilePhotoUrl: z.string().url().optional(),
  coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  initialPassword: z.string().min(6).max(128).optional(),
  sendInvite: z.boolean().default(false),
});

export const updateTeacherAdminSchema = createTeacherSchema
  .omit({ email: true, initialPassword: true, sendInvite: true })
  .partial()
  .extend({
    identityVerificationStatus: z
      .enum(["UNVERIFIED", "PENDING_REVIEW", "VERIFIED", "REJECTED"])
      .optional(),
  });

export const updateTeacherStatusSchema = z.object({
  approvalStatus: z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]),
  reason: z.string().trim().max(300).optional(),
});

export const updateTeacherSelfProfileSchema = z.object({
  phone: z.string().trim().min(8).max(20).optional(),
  residentialArea: z.string().trim().min(2).max(120).optional(),
  profilePhotoUrl: z.string().url().optional(),
  qualification: z.string().trim().min(2).max(150).optional(),
  institution: z.string().trim().min(2).max(150).optional(),
  teachingExperienceYears: z.number().min(0).max(60).optional(),
  subjects: z.array(z.string().trim().min(1)).min(1).optional(),
  classesTaught: z
    .array(z.number().int().refine((n) => (CLASS_LEVELS as readonly number[]).includes(n)))
    .min(1)
    .optional(),
  preferredTeachingLocations: z.array(z.string().trim().min(2)).min(1).optional(),
  expectedMonthlyFee: z.number().min(0).optional(),
  availability: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        endTime: z.string().regex(/^\d{2}:\d{2}$/),
      })
    )
    .optional(),
});

export const cloudinarySignatureSchema = z.object({
  folder: z.enum(["profiles", "attendance", "recordings"]),
  resourceType: z.enum(["image", "video", "raw"]).default("image"),
});

export const createEnrollmentRequestSchema = z.object({
  studentName: z.string().trim().min(2).max(120),
  profilePhotoUrl: z.string().url().optional(),
  classLevel: z.number().int().refine((n) => (CLASS_LEVELS as readonly number[]).includes(n)),
  subjects: z.array(z.string().trim().min(1)).min(1),
  parentName: z.string().trim().min(2).max(120),
  parentPhone: z.string().trim().min(8).max(20),
  studentAddress: z.string().trim().min(5).max(300),
  residentialArea: z.string().trim().min(2).max(120),
  preferredTuitionTiming: z.string().trim().min(2).max(120),
  proposedTeacherId: z.string().trim().min(3).max(40),
  monthlyFee: z.number().min(0),
  coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const adminCreateStudentSchema = z.object({
  studentName: z.string().trim().min(2).max(120),
  profilePhotoUrl: z.string().url().optional(),
  classLevel: z.number().int().refine((n) => (CLASS_LEVELS as readonly number[]).includes(n)),
  subjects: z.array(z.string().trim().min(1)).min(1),
  parentName: z.string().trim().min(2).max(120),
  parentPhone: z.string().trim().min(8).max(20),
  studentAddress: z.string().trim().min(5).max(300),
  residentialArea: z.string().trim().min(2).max(120),
  preferredTuitionTiming: z.string().trim().min(2).max(120),
  monthlyFee: z.number().min(0),
  teacherId: z.string().trim().min(3).max(40).optional(),
  studentEmail: z.string().trim().email().optional(),
  initialPassword: z.string().min(6).max(128).optional(),
  sendInvite: z.boolean().default(false),
});

export const reviewEnrollmentRequestSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  rejectionReason: z.string().trim().max(300).optional(),
  studentEmail: z.string().trim().email().optional(),
  initialPassword: z.string().min(6).max(128).optional(),
  sendInvite: z.boolean().default(false),
});

export const updateStudentProfileSchema = z.object({
  profilePhotoUrl: z.string().url("Please upload a valid profile image URL."),
});

export const createAssignmentSchema = z.object({
  teacherId: z.string().trim().min(3).max(40),
  studentId: z.string().trim().min(3).max(40),
  subjects: z.array(z.string().trim().min(1)).min(1),
  scheduleSummary: z.string().trim().min(2).max(160),
  monthlyFee: z.number().min(0),
});

export const reassignTeacherSchema = z.object({
  newTeacherId: z.string().trim().min(3).max(40),
  subjects: z.array(z.string().trim().min(1)).min(1).optional(),
  scheduleSummary: z.string().trim().min(2).max(160).optional(),
  monthlyFee: z.number().min(0).optional(),
});

export const teacherDiscoveryQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  classLevel: z.coerce
    .number()
    .int()
    .refine((n) => (CLASS_LEVELS as readonly number[]).includes(n))
    .optional(),
  classGroup: z.enum(["1-10", "11-12"]).optional(),
  subject: z.string().trim().max(60).optional(),
  area: z.string().trim().max(100).optional(),
  minExperienceYears: z.coerce.number().min(0).max(60).optional(),
  maxMonthlyFee: z.coerce.number().min(0).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  maxDistanceKm: z.coerce.number().positive().max(200).optional(),
  sortBy: z
    .enum(["distance", "fee_asc", "fee_desc", "experience_desc"])
    .default("distance"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const submitTuitionRequestSchema = z.object({
  teacherId: z.string().trim().min(3).max(40),
  classLevel: z.number().int().refine((n) => (CLASS_LEVELS as readonly number[]).includes(n)),
  subjects: z.array(z.string().trim().min(1)).min(1),
  preferredTuitionTiming: z.string().trim().min(2).max(120),
  notes: z.string().trim().max(500).optional(),
});

export const startSessionSchema = z.object({
  studentId: z.string().trim().min(3).max(40),
  selfieUrl: z.string().url("A verification selfie URL is required to start tuition."),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).max(10000).optional(),
  isMockLocation: z.boolean().optional(),
  deviceTimestamp: z.string().datetime().optional(),
});

export const endSessionSchema = z.object({
  selfieUrl: z.string().url("An end-of-session verification photo URL is required."),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).max(10000).optional(),
  isMockLocation: z.boolean().optional(),
  deviceTimestamp: z.string().datetime().optional(),
});

export const adminAdjustAttendanceSchema = z.object({
  status: z.enum([
    "PRESENT",
    "ABSENT",
    "LATE",
    "EARLY_DEPARTURE",
    "SESSION_INCOMPLETE",
    "PENDING_VERIFICATION",
  ]),
  adjustmentReason: z.string().trim().min(4).max(300),
});

export const grantRecordingConsentSchema = z.object({
  teacherId: z.string().trim().min(3).max(40),
  studentId: z.string().trim().min(3).max(40),
  teacherConsented: z.boolean(),
  parentGuardianConsented: z.boolean(),
  studentAssented: z.boolean(),
  allowParentPlayback: z.boolean().default(false),
});

export const createRecordingSchema = z.object({
  sessionId: z.string().trim().min(8),
  audioUrl: z.string().url(),
  cloudinaryPublicId: z.string().trim().min(2).max(300),
  durationSeconds: z.number().int().min(1).max(14400),
  retentionDays: z.number().int().min(7).max(365).default(90),
});

export const updateRecordingRetentionSchema = z.object({
  allowStudentParentAccess: z.boolean().optional(),
  retentionDays: z.number().int().min(1).max(365).optional(),
});

export const registerFcmTokenSchema = z.object({
  token: z.string().trim().min(10).max(500),
});

export const createPaymentInvoiceSchema = z.object({
  studentId: z.string().trim().min(3).max(40),
  billingMonth: z.string().regex(/^\d{4}-\d{2}$/, "Billing month must be YYYY-MM."),
  amount: z.number().min(0),
  notes: z.string().trim().max(300).optional(),
});

export const updatePaymentStatusSchema = z.object({
  status: z.enum(["PENDING", "PAID", "OVERDUE", "WAIVED"]),
  provider: z.enum(["MANUAL", "RAZORPAY"]).default("MANUAL"),
  providerPaymentId: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(300).optional(),
});

export const createComplaintSchema = z.object({
  subject: z.string().trim().min(3).max(160),
  description: z.string().trim().min(8).max(1500),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  againstTeacherId: z.string().trim().max(40).optional(),
});

export const resolveComplaintSchema = z.object({
  status: z.enum(["OPEN", "IN_REVIEW", "RESOLVED", "CLOSED"]),
  resolutionNotes: z.string().trim().min(3).max(600),
});

export const upsertSubjectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(20),
  classLevels: z
    .array(z.number().int().refine((n) => (CLASS_LEVELS as readonly number[]).includes(n)))
    .min(1),
  isActive: z.boolean().default(true),
});

export const adminPasswordRecoverySchema = z.object({
  newPassword: z.string().min(6, "Password must be at least 6 characters.").max(128).optional(),
  requireChangeOnNextLogin: z.boolean().default(true),
});

export const adminAccountStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]),
  reason: z.string().trim().max(300).optional(),
});
