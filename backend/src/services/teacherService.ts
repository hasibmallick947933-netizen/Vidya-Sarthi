import crypto from "node:crypto";
import {
  AccountStatus,
  AdminOverviewStats,
  ClassLevel,
  formatUniqueId,
  ID_PREFIX,
  TeacherAdminDetail,
} from "@vidya-sarthi/shared";
import { getFirebaseAdminApp } from "../config/firebase";
import { AppError } from "../middleware/errorHandler";
import {
  AttendanceModel,
  EnrollmentRequestModel,
  getNextSequence,
  NotificationModel,
  PaymentModel,
  StudentProfileModel,
  TeacherProfileDocument,
  TeacherProfileModel,
  TuitionSessionModel,
  UserModel,
} from "../models";
import { recordAuditLog } from "./auditService";

export interface IdentityProvisioner {
  createUser(input: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<{ uid: string }>;
  generatePasswordResetLink(email: string): Promise<string>;
  setPassword(uid: string, password: string): Promise<void>;
  disableUser(uid: string, disabled: boolean): Promise<void>;
}

export const firebaseIdentityProvisioner: IdentityProvisioner = {
  async createUser({ email, password, displayName }) {
    const auth = getFirebaseAdminApp().auth();
    const created = await auth.createUser({
      email,
      password,
      displayName,
      emailVerified: false,
    });
    return { uid: created.uid };
  },
  async generatePasswordResetLink(email) {
    const auth = getFirebaseAdminApp().auth();
    return auth.generatePasswordResetLink(email);
  },
  async setPassword(uid, password) {
    const auth = getFirebaseAdminApp().auth();
    await auth.updateUser(uid, { password });
  },
  async disableUser(uid, disabled) {
    const auth = getFirebaseAdminApp().auth();
    await auth.updateUser(uid, { disabled });
  },
};

function mapTeacherDetail(
  profile: TeacherProfileDocument,
  accountStatus: AccountStatus,
  mustChangePassword: boolean
): TeacherAdminDetail {
  return {
    id: String(profile._id),
    teacherId: profile.teacherId,
    fullName: profile.fullName,
    profilePhotoUrl: profile.profilePhotoUrl,
    phone: profile.phone,
    email: profile.email,
    residentialArea: profile.residentialArea,
    fullAddress: profile.fullAddress ?? "",
    dateOfBirth: profile.dateOfBirth?.toISOString(),
    gender: profile.gender,
    qualification: profile.qualification,
    institution: profile.institution,
    teachingExperienceYears: profile.teachingExperienceYears,
    subjects: profile.subjects,
    classesTaught: profile.classesTaught as ClassLevel[],
    preferredTeachingLocations: profile.preferredTeachingLocations,
    expectedMonthlyFee: profile.expectedMonthlyFee,
    identityVerificationStatus: profile.identityVerificationStatus,
    approvalStatus: profile.approvalStatus,
    accountStatus,
    mustChangePassword,
    availability: profile.availability ?? [],
    createdAt: profile.createdAt.toISOString(),
  };
}

export async function createTeacherAccount(
  input: {
    fullName: string;
    email: string;
    phone: string;
    dateOfBirth?: string;
    gender?: "FEMALE" | "MALE" | "NON_BINARY" | "PREFER_NOT_TO_SAY";
    residentialArea: string;
    fullAddress: string;
    qualification: string;
    institution: string;
    teachingExperienceYears: number;
    subjects: string[];
    classesTaught: number[];
    preferredTeachingLocations: string[];
    expectedMonthlyFee: number;
    profilePhotoUrl?: string;
    coordinates?: [number, number];
    initialPassword?: string;
    sendInvite?: boolean;
  },
  actor: { userId: string; ipAddress?: string; userAgent?: string },
  provisioner: IdentityProvisioner = firebaseIdentityProvisioner
): Promise<{ teacher: TeacherAdminDetail; inviteLink?: string }> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const existingEmail = await UserModel.findOne({ email: normalizedEmail });
  if (existingEmail) {
    throw new AppError(409, "EMAIL_ALREADY_REGISTERED", "An account with this email already exists.");
  }

  const tempPassword =
    input.initialPassword ?? `VS_${crypto.randomBytes(8).toString("hex")}`;

  const fbUser = await provisioner.createUser({
    email: normalizedEmail,
    password: tempPassword,
    displayName: input.fullName,
  });

  const seq = await getNextSequence("TEACHER");
  const teacherId = formatUniqueId(ID_PREFIX.TEACHER, seq);

  const userDoc = await UserModel.create({
    firebaseUid: fbUser.uid,
    uniqueLoginId: teacherId,
    email: normalizedEmail,
    fullName: input.fullName,
    phone: input.phone,
    role: "TEACHER",
    status: "ACTIVE",
    mustChangePassword: true,
    createdByUserId: actor.userId,
  });

  const profileDoc = await TeacherProfileModel.create({
    userId: userDoc._id,
    teacherId,
    fullName: input.fullName,
    profilePhotoUrl: input.profilePhotoUrl,
    dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
    gender: input.gender,
    phone: input.phone,
    email: normalizedEmail,
    residentialArea: input.residentialArea,
    fullAddress: input.fullAddress,
    location: {
      type: "Point",
      coordinates: input.coordinates ?? [88.3639, 22.5726],
    },
    qualification: input.qualification,
    institution: input.institution,
    teachingExperienceYears: input.teachingExperienceYears,
    subjects: input.subjects,
    classesTaught: input.classesTaught,
    preferredTeachingLocations: input.preferredTeachingLocations,
    expectedMonthlyFee: input.expectedMonthlyFee,
    identityVerificationStatus: "VERIFIED",
    approvalStatus: "APPROVED",
  });

  let inviteLink: string | undefined;
  if (input.sendInvite) {
    inviteLink = await provisioner.generatePasswordResetLink(normalizedEmail);
  }

  await NotificationModel.create({
    recipientUserId: userDoc._id,
    title: "Welcome to Vidya Sarthi",
    body: `Your educator account (${teacherId}) has been created. Please update your password on first login.`,
    category: "SYSTEM",
  });

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: "ADMIN",
    action: "ADMIN_TEACHER_CREATED",
    targetCollection: "teacher_profiles",
    targetDocumentId: String(profileDoc._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
    metadata: { teacherId, email: normalizedEmail },
  });

  return {
    teacher: mapTeacherDetail(profileDoc, userDoc.status, userDoc.mustChangePassword),
    inviteLink,
  };
}

export async function listTeachersForAdmin(query: {
  search?: string;
  approvalStatus?: string;
  subject?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: TeacherAdminDetail[];
  total: number;
  page: number;
  limit: number;
}> {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 10));

  const filter: Record<string, unknown> = {};
  if (query.approvalStatus && query.approvalStatus !== "ALL") {
    filter.approvalStatus = query.approvalStatus;
  }
  if (query.subject) {
    filter.subjects = query.subject;
  }
  if (query.search?.trim()) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { fullName: regex },
      { teacherId: regex },
      { email: regex },
      { residentialArea: regex },
    ];
  }

  const [profiles, total] = await Promise.all([
    TeacherProfileModel.find(filter)
      .select("+fullAddress")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    TeacherProfileModel.countDocuments(filter),
  ]);

  const userIds = profiles.map((p) => p.userId);
  const users = await UserModel.find({ _id: { $in: userIds } }).select(
    "status mustChangePassword"
  );
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  const items = profiles.map((p) => {
    const u = userMap.get(String(p.userId));
    return mapTeacherDetail(p, u?.status ?? "ACTIVE", u?.mustChangePassword ?? false);
  });

  return { items, total, page, limit };
}

export async function updateTeacherStatusByAdmin(
  teacherId: string,
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED",
  reason: string | undefined,
  actor: { userId: string; ipAddress?: string; userAgent?: string },
  provisioner: IdentityProvisioner = firebaseIdentityProvisioner
): Promise<TeacherAdminDetail> {
  const profile = await TeacherProfileModel.findOne({
    teacherId: teacherId.toUpperCase(),
  }).select("+fullAddress");

  if (!profile) {
    throw new AppError(404, "TEACHER_NOT_FOUND", `Teacher ${teacherId} was not found.`);
  }

  const nextAccountStatus: AccountStatus =
    approvalStatus === "APPROVED"
      ? "ACTIVE"
      : approvalStatus === "SUSPENDED"
        ? "SUSPENDED"
        : approvalStatus === "REJECTED"
          ? "REJECTED"
          : "PENDING";

  profile.approvalStatus = approvalStatus;
  if (approvalStatus === "APPROVED") {
    profile.identityVerificationStatus = "VERIFIED";
  } else if (approvalStatus === "REJECTED") {
    profile.identityVerificationStatus = "REJECTED";
  }
  await profile.save();

  const user = await UserModel.findByIdAndUpdate(
    profile.userId,
    { $set: { status: nextAccountStatus } },
    { new: true }
  );

  if (user) {
    await provisioner.disableUser(user.firebaseUid, nextAccountStatus !== "ACTIVE");
    await NotificationModel.create({
      recipientUserId: user._id,
      title: `Account status: ${approvalStatus}`,
      body: reason
        ? `Your Vidya Sarthi educator status is now ${approvalStatus}. Note: ${reason}`
        : `Your Vidya Sarthi educator status was updated to ${approvalStatus}.`,
      category: "SYSTEM",
    });
  }

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: "ADMIN",
    action: "ADMIN_TEACHER_STATUS_UPDATED",
    targetCollection: "teacher_profiles",
    targetDocumentId: String(profile._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
    metadata: { teacherId: profile.teacherId, approvalStatus, reason },
  });

  return mapTeacherDetail(profile, nextAccountStatus, user?.mustChangePassword ?? false);
}

export async function updateTeacherDetailsByAdmin(
  teacherId: string,
  updates: Record<string, unknown>,
  actor: { userId: string; ipAddress?: string; userAgent?: string }
): Promise<TeacherAdminDetail> {
  const profile = await TeacherProfileModel.findOneAndUpdate(
    { teacherId: teacherId.toUpperCase() },
    { $set: updates },
    { new: true, runValidators: true }
  ).select("+fullAddress");

  if (!profile) {
    throw new AppError(404, "TEACHER_NOT_FOUND", `Teacher ${teacherId} was not found.`);
  }

  const user = await UserModel.findByIdAndUpdate(
    profile.userId,
    {
      $set: {
        ...(typeof updates.fullName === "string" ? { fullName: updates.fullName } : {}),
        ...(typeof updates.phone === "string" ? { phone: updates.phone } : {}),
      },
    },
    { new: true }
  );

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: "ADMIN",
    action: "ADMIN_TEACHER_UPDATED",
    targetCollection: "teacher_profiles",
    targetDocumentId: String(profile._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
    metadata: { teacherId: profile.teacherId, fields: Object.keys(updates) },
  });

  return mapTeacherDetail(profile, user?.status ?? "ACTIVE", user?.mustChangePassword ?? false);
}

export async function getTeacherSelfProfile(userId: string): Promise<TeacherAdminDetail> {
  const profile = await TeacherProfileModel.findOne({ userId }).select("+fullAddress");
  if (!profile) {
    throw new AppError(404, "TEACHER_PROFILE_NOT_FOUND", "Teacher profile not found.");
  }
  const user = await UserModel.findById(userId).select("status mustChangePassword");
  return mapTeacherDetail(profile, user?.status ?? "ACTIVE", user?.mustChangePassword ?? false);
}

export async function updateTeacherSelfProfile(
  userId: string,
  updates: Record<string, unknown>,
  meta: { ipAddress?: string; userAgent?: string }
): Promise<TeacherAdminDetail> {
  const profile = await TeacherProfileModel.findOneAndUpdate(
    { userId },
    { $set: updates },
    { new: true, runValidators: true }
  ).select("+fullAddress");

  if (!profile) {
    throw new AppError(404, "TEACHER_PROFILE_NOT_FOUND", "Teacher profile not found.");
  }

  if (typeof updates.phone === "string") {
    await UserModel.findByIdAndUpdate(userId, { $set: { phone: updates.phone } });
  }

  await recordAuditLog({
    actorUserId: userId,
    actorRole: "TEACHER",
    action: "TEACHER_PROFILE_UPDATED",
    targetCollection: "teacher_profiles",
    targetDocumentId: String(profile._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { fields: Object.keys(updates) },
  });

  const user = await UserModel.findById(userId).select("status mustChangePassword");
  return mapTeacherDetail(profile, user?.status ?? "ACTIVE", user?.mustChangePassword ?? false);
}

export async function getAdminDashboardStats(): Promise<AdminOverviewStats> {
  const todayKey = new Date().toISOString().slice(0, 10);
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [
    totalTeachers,
    activeTeachers,
    pendingTeachers,
    suspendedTeachers,
    totalStudents,
    activeStudents,
    pendingEnrollments,
    totalSessions,
    activeSessionsCount,
    todayAttendanceCount,
    totalAttendanceCount,
    presentAttendanceCount,
    paidAgg,
    pendingAgg,
  ] = await Promise.all([
    TeacherProfileModel.countDocuments({}),
    TeacherProfileModel.countDocuments({ approvalStatus: "APPROVED" }),
    TeacherProfileModel.countDocuments({ approvalStatus: "PENDING" }),
    TeacherProfileModel.countDocuments({ approvalStatus: "SUSPENDED" }),
    StudentProfileModel.countDocuments({}),
    UserModel.countDocuments({ role: "STUDENT", status: "ACTIVE" }),
    EnrollmentRequestModel.countDocuments({ status: "PENDING" }),
    TuitionSessionModel.countDocuments({}),
    TuitionSessionModel.countDocuments({ status: "STARTED" }),
    AttendanceModel.countDocuments({ dateKey: todayKey }),
    AttendanceModel.countDocuments({}),
    AttendanceModel.countDocuments({ status: { $in: ["PRESENT", "LATE", "EARLY_DEPARTURE"] } }),
    PaymentModel.aggregate([
      { $match: { billingMonth: currentMonth, status: "PAID" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    PaymentModel.aggregate([
      { $match: { status: { $in: ["PENDING", "OVERDUE"] } } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  const attendanceRatePercent =
    totalAttendanceCount > 0
      ? Math.round((presentAttendanceCount / totalAttendanceCount) * 1000) / 10
      : 100;

  return {
    totalTeachers,
    activeTeachers,
    pendingTeachers,
    suspendedTeachers,
    totalStudents,
    activeStudents,
    pendingEnrollments,
    totalSessions,
    activeSessionsCount,
    todayAttendanceCount,
    attendanceRatePercent,
    monthlyRevenue: paidAgg[0]?.total ?? 0,
    outstandingPayments: pendingAgg[0]?.total ?? 0,
  };
}
