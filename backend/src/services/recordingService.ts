import {
  ConsentRecordDTO,
  RecordingDTO,
  UserRole,
} from "@vidya-sarthi/shared";
import { AppError } from "../middleware/errorHandler";
import {
  AssignmentModel,
  ConsentRecordDocument,
  ConsentRecordModel,
  NotificationModel,
  RecordingDocument,
  RecordingModel,
  StudentProfileModel,
  TeacherProfileModel,
  TuitionSessionModel,
} from "../models";
import { recordAuditLog } from "./auditService";
import { destroyCloudinaryAsset } from "./cloudinaryService";

async function mapConsentDto(doc: ConsentRecordDocument): Promise<ConsentRecordDTO> {
  const [teacher, student] = await Promise.all([
    TeacherProfileModel.findById(doc.teacherProfileId).select("teacherId fullName").lean(),
    StudentProfileModel.findById(doc.studentProfileId).select("studentId fullName").lean(),
  ]);
  return {
    id: String(doc._id),
    teacherId: teacher?.teacherId ?? "UNKNOWN",
    teacherName: teacher?.fullName ?? "Unknown",
    studentId: student?.studentId ?? "UNKNOWN",
    studentName: student?.fullName ?? "Unknown",
    teacherConsented: doc.teacherConsented,
    parentGuardianConsented: doc.parentGuardianConsented,
    studentAssented: doc.studentAssented,
    allowParentPlayback: doc.allowParentPlayback,
    allPartiesConsented:
      doc.status === "ACTIVE" &&
      doc.teacherConsented &&
      doc.parentGuardianConsented &&
      doc.studentAssented,
    status: doc.status,
    grantedAt: doc.grantedAt?.toISOString(),
    revokedAt: doc.revokedAt?.toISOString(),
  };
}

async function mapRecordingDto(doc: RecordingDocument): Promise<RecordingDTO> {
  const [teacher, student] = await Promise.all([
    TeacherProfileModel.findById(doc.teacherProfileId).select("teacherId fullName").lean(),
    StudentProfileModel.findById(doc.studentProfileId).select("studentId fullName").lean(),
  ]);
  return {
    id: String(doc._id),
    sessionId: String(doc.sessionId),
    teacherId: teacher?.teacherId ?? "UNKNOWN",
    teacherName: teacher?.fullName ?? "Unknown",
    studentId: student?.studentId ?? "UNKNOWN",
    studentName: student?.fullName ?? "Unknown",
    audioUrl: doc.audioUrl,
    durationSeconds: doc.durationSeconds,
    allowStudentParentAccess: doc.allowStudentParentAccess,
    retentionExpiresAt: doc.retentionExpiresAt.toISOString(),
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function grantOrUpdateConsent(
  actor: { userId: string; role: UserRole; ipAddress?: string; userAgent?: string },
  input: {
    teacherId: string;
    studentId: string;
    teacherConsented: boolean;
    parentGuardianConsented: boolean;
    studentAssented: boolean;
    allowParentPlayback: boolean;
  }
): Promise<ConsentRecordDTO> {
  const [teacher, student] = await Promise.all([
    TeacherProfileModel.findOne({ teacherId: input.teacherId.toUpperCase() }),
    StudentProfileModel.findOne({ studentId: input.studentId.toUpperCase() }),
  ]);

  if (!teacher) throw new AppError(404, "TEACHER_NOT_FOUND", "Teacher not found.");
  if (!student) throw new AppError(404, "STUDENT_NOT_FOUND", "Student not found.");

  // Enforce ownership
  if (actor.role === "TEACHER" && String(teacher.userId) !== actor.userId) {
    throw new AppError(403, "FORBIDDEN", "Teachers can only manage consent for their own sessions.");
  }
  if (
    (actor.role === "STUDENT" || actor.role === "PARENT") &&
    String(student.userId) !== actor.userId
  ) {
    throw new AppError(403, "FORBIDDEN", "You can only manage consent for your own account.");
  }

  const assignment = await AssignmentModel.findOne({
    teacherProfileId: teacher._id,
    studentProfileId: student._id,
    status: "ACTIVE",
  });
  if (!assignment) {
    throw new AppError(
      400,
      "NO_ACTIVE_ASSIGNMENT",
      "An active teacher-student assignment is required before recording consent can be recorded."
    );
  }

  let doc = await ConsentRecordModel.findOne({
    teacherProfileId: teacher._id,
    studentProfileId: student._id,
    status: "ACTIVE",
  });

  if (!doc) {
    doc = new ConsentRecordModel({
      teacherProfileId: teacher._id,
      studentProfileId: student._id,
      status: "ACTIVE",
      teacherConsented: false,
      parentGuardianConsented: false,
      studentAssented: false,
      allowParentPlayback: false,
    });
  }

  if (actor.role === "ADMIN") {
    doc.teacherConsented = input.teacherConsented;
    doc.parentGuardianConsented = input.parentGuardianConsented;
    doc.studentAssented = input.studentAssented;
    doc.allowParentPlayback = input.allowParentPlayback;
  } else if (actor.role === "TEACHER") {
    // Teacher can only affirm their own teacher consent; cannot forge guardian/student consent
    doc.teacherConsented = input.teacherConsented;
  } else {
    doc.parentUserId = actor.userId as never;
    doc.parentGuardianConsented = input.parentGuardianConsented;
    doc.studentAssented = input.studentAssented;
    doc.allowParentPlayback = input.allowParentPlayback;
  }

  if (doc.teacherConsented && doc.parentGuardianConsented && doc.studentAssented && !doc.grantedAt) {
    doc.grantedAt = new Date();
  }

  await doc.save();

  await NotificationModel.create({
    recipientUserId: actor.role === "TEACHER" ? student.userId : teacher.userId,
    title: "Audio Recording Consent Updated",
    body: `Recording consent for ${teacher.teacherId} & ${student.studentId} was updated.`,
    category: "SYSTEM",
  });

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: actor.role,
    action: "RECORDING_CONSENT_UPDATED",
    targetCollection: "consent_records",
    targetDocumentId: String(doc._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
    metadata: {
      teacherId: teacher.teacherId,
      studentId: student.studentId,
      teacherConsented: doc.teacherConsented,
      parentGuardianConsented: doc.parentGuardianConsented,
      studentAssented: doc.studentAssented,
      allowParentPlayback: doc.allowParentPlayback,
    },
  });

  return mapConsentDto(doc);
}

export async function revokeConsent(
  actor: { userId: string; role: UserRole; ipAddress?: string; userAgent?: string },
  consentId: string
): Promise<ConsentRecordDTO> {
  const doc = await ConsentRecordModel.findById(consentId);
  if (!doc || doc.status !== "ACTIVE") {
    throw new AppError(404, "CONSENT_NOT_FOUND", "Active consent record not found.");
  }

  const [teacher, student] = await Promise.all([
    TeacherProfileModel.findById(doc.teacherProfileId),
    StudentProfileModel.findById(doc.studentProfileId),
  ]);

  const isParticipant =
    actor.role === "ADMIN" ||
    String(teacher?.userId) === actor.userId ||
    String(student?.userId) === actor.userId;

  if (!isParticipant) {
    throw new AppError(403, "FORBIDDEN", "Not authorised to revoke this consent record.");
  }

  doc.status = "REVOKED";
  doc.revokedAt = new Date();
  await doc.save();

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: actor.role,
    action: "RECORDING_CONSENT_REVOKED",
    targetCollection: "consent_records",
    targetDocumentId: String(doc._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  return mapConsentDto(doc);
}

export async function listConsentsForActor(actor: {
  userId: string;
  role: UserRole;
}): Promise<ConsentRecordDTO[]> {
  let filter: Record<string, unknown> = {};
  if (actor.role === "TEACHER") {
    const t = await TeacherProfileModel.findOne({ userId: actor.userId });
    if (!t) return [];
    filter = { teacherProfileId: t._id };
  } else if (actor.role === "STUDENT" || actor.role === "PARENT") {
    const s = await StudentProfileModel.findOne({ userId: actor.userId });
    if (!s) return [];
    filter = { studentProfileId: s._id };
  }

  const docs = await ConsentRecordModel.find(filter).sort({ updatedAt: -1 }).limit(30);
  return Promise.all(docs.map(mapConsentDto));
}

export async function createSessionRecording(
  teacherUserId: string,
  input: {
    sessionId: string;
    audioUrl: string;
    cloudinaryPublicId: string;
    durationSeconds: number;
    retentionDays: number;
  },
  meta: { ipAddress?: string; userAgent?: string }
): Promise<RecordingDTO> {
  const teacher = await TeacherProfileModel.findOne({ userId: teacherUserId });
  if (!teacher) {
    throw new AppError(404, "TEACHER_PROFILE_NOT_FOUND", "Teacher profile not found.");
  }

  const session = await TuitionSessionModel.findOne({
    _id: input.sessionId,
    teacherProfileId: teacher._id,
  });
  if (!session) {
    throw new AppError(404, "SESSION_NOT_FOUND", "Tuition session not found for this teacher.");
  }

  const consent = await ConsentRecordModel.findOne({
    teacherProfileId: teacher._id,
    studentProfileId: session.studentProfileId,
    status: "ACTIVE",
  });

  if (
    !consent ||
    !consent.teacherConsented ||
    !consent.parentGuardianConsented ||
    !consent.studentAssented
  ) {
    throw new AppError(
      403,
      "RECORDING_CONSENT_REQUIRED",
      "Informed consent from teacher, parent/guardian, and student is required before saving recordings."
    );
  }

  const retentionExpiresAt = new Date(
    Date.now() + input.retentionDays * 24 * 60 * 60 * 1000
  );

  const recording = await RecordingModel.create({
    sessionId: session._id,
    teacherProfileId: teacher._id,
    studentProfileId: session.studentProfileId,
    consentRecordId: consent._id,
    audioUrl: input.audioUrl,
    cloudinaryPublicId: input.cloudinaryPublicId,
    durationSeconds: input.durationSeconds,
    allowStudentParentAccess: consent.allowParentPlayback,
    retentionExpiresAt,
  });

  await recordAuditLog({
    actorUserId: teacherUserId,
    actorRole: "TEACHER",
    action: "SESSION_RECORDING_SAVED",
    targetCollection: "recordings",
    targetDocumentId: String(recording._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      sessionId: String(session._id),
      durationSeconds: input.durationSeconds,
    },
  });

  return mapRecordingDto(recording);
}

export async function listRecordingsForActor(actor: {
  userId: string;
  role: UserRole;
}): Promise<RecordingDTO[]> {
  const filter: Record<string, unknown> = { deletedAt: { $exists: false } };

  if (actor.role === "TEACHER") {
    const t = await TeacherProfileModel.findOne({ userId: actor.userId });
    if (!t) return [];
    filter.teacherProfileId = t._id;
  } else if (actor.role === "STUDENT" || actor.role === "PARENT") {
    const s = await StudentProfileModel.findOne({ userId: actor.userId });
    if (!s) return [];
    filter.studentProfileId = s._id;
    filter.allowStudentParentAccess = true;
  }

  const docs = await RecordingModel.find(filter).sort({ createdAt: -1 }).limit(30);
  return Promise.all(docs.map(mapRecordingDto));
}

export async function updateRecordingRetentionByAdmin(
  adminUserId: string,
  recordingId: string,
  input: { allowStudentParentAccess?: boolean; retentionDays?: number },
  meta: { ipAddress?: string; userAgent?: string }
): Promise<RecordingDTO> {
  const rec = await RecordingModel.findOne({
    _id: recordingId,
    deletedAt: { $exists: false },
  });
  if (!rec) {
    throw new AppError(404, "RECORDING_NOT_FOUND", "Recording not found.");
  }

  if (typeof input.allowStudentParentAccess === "boolean") {
    rec.allowStudentParentAccess = input.allowStudentParentAccess;
  }
  if (typeof input.retentionDays === "number") {
    rec.retentionExpiresAt = new Date(Date.now() + input.retentionDays * 24 * 60 * 60 * 1000);
  }
  await rec.save();

  await recordAuditLog({
    actorUserId: adminUserId,
    actorRole: "ADMIN",
    action: "ADMIN_RECORDING_RETENTION_UPDATED",
    targetCollection: "recordings",
    targetDocumentId: String(rec._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: input,
  });

  return mapRecordingDto(rec);
}

export async function deleteRecordingByAdmin(
  adminUserId: string,
  recordingId: string,
  meta: { ipAddress?: string; userAgent?: string }
): Promise<{ deleted: true; id: string }> {
  const rec = await RecordingModel.findOne({
    _id: recordingId,
    deletedAt: { $exists: false },
  });
  if (!rec) {
    throw new AppError(404, "RECORDING_NOT_FOUND", "Recording not found.");
  }

  rec.deletedAt = new Date();
  await rec.save();
  await destroyCloudinaryAsset(rec.cloudinaryPublicId, "video");

  await recordAuditLog({
    actorUserId: adminUserId,
    actorRole: "ADMIN",
    action: "ADMIN_RECORDING_DELETED",
    targetCollection: "recordings",
    targetDocumentId: String(rec._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { deleted: true, id: String(rec._id) };
}
