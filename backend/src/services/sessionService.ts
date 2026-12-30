import {
  AttendanceRecordDTO,
  AttendanceStatus,
  TuitionSessionSummary,
} from "@vidya-sarthi/shared";
import { env } from "../config/env";
import { AppError } from "../middleware/errorHandler";
import {
  AssignmentModel,
  AttendanceDocument,
  AttendanceModel,
  NotificationModel,
  StudentProfileModel,
  TeacherProfileModel,
  TuitionSessionDocument,
  TuitionSessionModel,
  UserModel,
} from "../models";
import { recordAuditLog } from "./auditService";

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function evaluateLocationChecks(input: {
  distanceMeters: number;
  maxRadiusMeters: number;
  boundaryFlag: string;
  accuracyMeters?: number;
  isMockLocation?: boolean;
  deviceTimestamp?: string;
  serverNow: Date;
}): string[] {
  const flags: string[] = [];
  if (input.isMockLocation) flags.push("MOCK_LOCATION_REPORTED");
  if (typeof input.accuracyMeters === "number" && input.accuracyMeters > 100) {
    flags.push("LOW_GPS_ACCURACY");
  }
  if (input.deviceTimestamp) {
    const driftMs = Math.abs(input.serverNow.getTime() - new Date(input.deviceTimestamp).getTime());
    if (driftMs > 5 * 60 * 1000) {
      flags.push("DEVICE_CLOCK_SKEW");
    }
  }
  if (input.distanceMeters > input.maxRadiusMeters) {
    flags.push(input.boundaryFlag);
  }
  return flags;
}

async function hydrateSessionDto(
  session: TuitionSessionDocument,
  attendance?: AttendanceDocument | null
): Promise<TuitionSessionSummary> {
  const [teacher, student, att] = await Promise.all([
    TeacherProfileModel.findById(session.teacherProfileId).select("teacherId fullName").lean(),
    StudentProfileModel.findById(session.studentProfileId).select("studentId fullName").lean(),
    attendance !== undefined
      ? Promise.resolve(attendance)
      : AttendanceModel.findOne({ sessionId: session._id }),
  ]);

  return {
    id: String(session._id),
    teacherId: teacher?.teacherId ?? "UNKNOWN",
    teacherName: teacher?.fullName,
    studentId: student?.studentId ?? "UNKNOWN",
    studentName: student?.fullName,
    status: session.status,
    attendanceStatus: att?.status ?? "PENDING_VERIFICATION",
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString(),
    durationMinutes: session.durationMinutes,
    startDistanceMeters: session.startDistanceMeters,
    endDistanceMeters: session.endDistanceMeters,
    startSelfieUrl: session.startSelfieUrl,
    endSelfieUrl: session.endSelfieUrl,
    antiAbuseFlags: session.antiAbuseFlags ?? [],
  };
}

export async function startTuitionSession(
  teacherUserId: string,
  input: {
    studentId: string;
    selfieUrl: string;
    lat: number;
    lng: number;
    accuracyMeters?: number;
    isMockLocation?: boolean;
    deviceTimestamp?: string;
  },
  meta: { ipAddress?: string; userAgent?: string }
): Promise<TuitionSessionSummary> {
  const teacher = await TeacherProfileModel.findOne({ userId: teacherUserId });
  if (!teacher || teacher.approvalStatus !== "APPROVED") {
    throw new AppError(403, "TEACHER_NOT_ACTIVE", "Only active, approved teachers can start sessions.");
  }

  const student = await StudentProfileModel.findOne({
    studentId: input.studentId.toUpperCase(),
  });
  if (!student) {
    throw new AppError(404, "STUDENT_NOT_FOUND", `Student ${input.studentId} not found.`);
  }

  const assignment = await AssignmentModel.findOne({
    teacherProfileId: teacher._id,
    studentProfileId: student._id,
    status: "ACTIVE",
  });
  if (!assignment) {
    throw new AppError(
      403,
      "NOT_ASSIGNED_TO_STUDENT",
      "You are not actively assigned to this student."
    );
  }

  const existingActive = await TuitionSessionModel.findOne({
    teacherProfileId: teacher._id,
    status: "STARTED",
  });
  if (existingActive) {
    throw new AppError(
      409,
      "ACTIVE_SESSION_EXISTS",
      "You already have an active tuition session in progress. End it before starting another."
    );
  }

  const serverNow = new Date();
  const [studentLng, studentLat] = student.location?.coordinates ?? [0, 0];
  const startDistanceMeters = calculateDistanceMeters(
    input.lat,
    input.lng,
    studentLat,
    studentLng
  );

  const flags = evaluateLocationChecks({
    distanceMeters: startDistanceMeters,
    maxRadiusMeters: env.GEOFENCE_MAX_RADIUS_METERS,
    boundaryFlag: "OUTSIDE_GEOFENCE_START",
    accuracyMeters: input.accuracyMeters,
    isMockLocation: input.isMockLocation,
    deviceTimestamp: input.deviceTimestamp,
    serverNow,
  });

  const session = await TuitionSessionModel.create({
    assignmentId: assignment._id,
    teacherProfileId: teacher._id,
    studentProfileId: student._id,
    status: "STARTED",
    startedAt: serverNow,
    startLocation: { type: "Point", coordinates: [input.lng, input.lat] },
    startDistanceMeters,
    startSelfieUrl: input.selfieUrl,
    antiAbuseFlags: flags,
    deviceIntegrityMeta: {
      startAccuracyMeters: input.accuracyMeters,
      startMockReported: Boolean(input.isMockLocation),
    },
  });

  const dateKey = serverNow.toISOString().slice(0, 10);
  const attendance = await AttendanceModel.create({
    sessionId: session._id,
    teacherProfileId: teacher._id,
    studentProfileId: student._id,
    dateKey,
    status: "PENDING_VERIFICATION",
    locationVerified: startDistanceMeters <= env.GEOFENCE_MAX_RADIUS_METERS && flags.length === 0,
    startPhotoUrl: input.selfieUrl,
    totalDurationMinutes: 0,
  });

  await NotificationModel.create({
    recipientUserId: student.userId,
    title: "Tuition Session Started",
    body: `${teacher.fullName} started your tuition session at ${serverNow.toISOString()}.`,
    category: "ATTENDANCE",
    metadata: { sessionId: String(session._id) },
  });

  if (flags.length > 0) {
    const admins = await UserModel.find({ role: "ADMIN", status: "ACTIVE" }).select("_id");
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({
          recipientUserId: a._id,
          title: "Attendance Verification Flagged",
          body: `${teacher.teacherId} started session for ${student.studentId} with flags: ${flags.join(", ")}.`,
          category: "ATTENDANCE",
          metadata: { sessionId: String(session._id), flags },
        }))
      );
    }
  }

  await recordAuditLog({
    actorUserId: teacherUserId,
    actorRole: "TEACHER",
    action: "TUITION_SESSION_STARTED",
    targetCollection: "tuition_sessions",
    targetDocumentId: String(session._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      studentId: student.studentId,
      startDistanceMeters,
      flags,
    },
  });

  return hydrateSessionDto(session, attendance);
}

export async function endTuitionSession(
  teacherUserId: string,
  sessionId: string,
  input: {
    selfieUrl: string;
    lat: number;
    lng: number;
    accuracyMeters?: number;
    isMockLocation?: boolean;
    deviceTimestamp?: string;
  },
  meta: { ipAddress?: string; userAgent?: string }
): Promise<TuitionSessionSummary> {
  const teacher = await TeacherProfileModel.findOne({ userId: teacherUserId });
  if (!teacher) {
    throw new AppError(404, "TEACHER_PROFILE_NOT_FOUND", "Teacher profile not found.");
  }

  const session = await TuitionSessionModel.findOne({
    _id: sessionId,
    teacherProfileId: teacher._id,
  });
  if (!session) {
    throw new AppError(404, "SESSION_NOT_FOUND", "Tuition session not found.");
  }
  if (session.status !== "STARTED") {
    throw new AppError(
      409,
      "SESSION_NOT_ACTIVE",
      `Cannot end session with status ${session.status}.`
    );
  }

  const student = await StudentProfileModel.findById(session.studentProfileId);
  if (!student) {
    throw new AppError(404, "STUDENT_NOT_FOUND", "Student profile not found.");
  }

  const serverNow = new Date();
  const [studentLng, studentLat] = student.location?.coordinates ?? [0, 0];
  const endDistanceMeters = calculateDistanceMeters(input.lat, input.lng, studentLat, studentLng);
  const durationMinutes = Math.max(
    0,
    Math.round((serverNow.getTime() - session.startedAt.getTime()) / 60000)
  );

  const endFlags = evaluateLocationChecks({
    distanceMeters: endDistanceMeters,
    maxRadiusMeters: env.GEOFENCE_MAX_RADIUS_METERS,
    boundaryFlag: "OUTSIDE_GEOFENCE_END",
    accuracyMeters: input.accuracyMeters,
    isMockLocation: input.isMockLocation,
    deviceTimestamp: input.deviceTimestamp,
    serverNow,
  });

  if (input.selfieUrl === session.startSelfieUrl) {
    endFlags.push("DUPLICATE_SELFIE_URL");
  }

  const [startLng, startLat] = session.startLocation.coordinates;
  const jumpMeters = calculateDistanceMeters(startLat ?? 0, startLng ?? 0, input.lat, input.lng);
  const elapsedHours = Math.max((serverNow.getTime() - session.startedAt.getTime()) / 3600000, 1 / 3600);
  if (jumpMeters > 500 && jumpMeters / 1000 / elapsedHours > 120) {
    endFlags.push("IMPLAUSIBLE_MOVEMENT");
  }

  const combinedFlags = Array.from(new Set([...(session.antiAbuseFlags ?? []), ...endFlags]));

  let attendanceStatus: AttendanceStatus;
  if (combinedFlags.length > 0) {
    attendanceStatus = "PENDING_VERIFICATION";
  } else if (durationMinutes < 15) {
    attendanceStatus = "EARLY_DEPARTURE";
  } else {
    attendanceStatus = "PRESENT";
  }

  session.endedAt = serverNow;
  session.durationMinutes = durationMinutes;
  session.endLocation = { type: "Point", coordinates: [input.lng, input.lat] };
  session.endDistanceMeters = endDistanceMeters;
  session.endSelfieUrl = input.selfieUrl;
  session.antiAbuseFlags = combinedFlags;
  session.status = combinedFlags.length > 0 ? "FLAGGED" : "COMPLETED";
  await session.save();

  const attendance = await AttendanceModel.findOneAndUpdate(
    { sessionId: session._id },
    {
      $set: {
        status: attendanceStatus,
        locationVerified:
          combinedFlags.length === 0 &&
          session.startDistanceMeters <= env.GEOFENCE_MAX_RADIUS_METERS &&
          endDistanceMeters <= env.GEOFENCE_MAX_RADIUS_METERS,
        endPhotoUrl: input.selfieUrl,
        totalDurationMinutes: durationMinutes,
      },
    },
    { new: true }
  );

  await NotificationModel.create({
    recipientUserId: student.userId,
    title: "Tuition Session Completed",
    body: `${teacher.fullName} ended your session (${durationMinutes} min). Attendance: ${attendanceStatus}.`,
    category: "ATTENDANCE",
    metadata: { sessionId: String(session._id), attendanceStatus },
  });

  if (combinedFlags.length > 0) {
    const admins = await UserModel.find({ role: "ADMIN", status: "ACTIVE" }).select("_id");
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({
          recipientUserId: a._id,
          title: "Session Flagged for Attendance Review",
          body: `Session ${String(session._id)} (${teacher.teacherId} / ${student.studentId}) flagged: ${combinedFlags.join(", ")}.`,
          category: "ATTENDANCE",
          metadata: { sessionId: String(session._id), flags: combinedFlags },
        }))
      );
    }
  }

  await recordAuditLog({
    actorUserId: teacherUserId,
    actorRole: "TEACHER",
    action: "TUITION_SESSION_ENDED",
    targetCollection: "tuition_sessions",
    targetDocumentId: String(session._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      studentId: student.studentId,
      durationMinutes,
      endDistanceMeters,
      attendanceStatus,
      flags: combinedFlags,
    },
  });

  return hydrateSessionDto(session, attendance);
}

export async function listSessionsForTeacher(
  teacherUserId: string
): Promise<{ activeSession: TuitionSessionSummary | null; history: TuitionSessionSummary[] }> {
  const teacher = await TeacherProfileModel.findOne({ userId: teacherUserId });
  if (!teacher) {
    throw new AppError(404, "TEACHER_PROFILE_NOT_FOUND", "Teacher profile not found.");
  }

  const sessions = await TuitionSessionModel.find({ teacherProfileId: teacher._id })
    .sort({ startedAt: -1 })
    .limit(30);

  const hydrated = await Promise.all(sessions.map((s) => hydrateSessionDto(s)));
  const activeSession = hydrated.find((s) => s.status === "STARTED") ?? null;
  return { activeSession, history: hydrated };
}

export async function listAttendanceRecords(filterInput: {
  teacherUserId?: string;
  studentUserId?: string;
  status?: string;
  flaggedOnly?: boolean;
  dateKey?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: AttendanceRecordDTO[]; total: number; page: number; limit: number }> {
  const page = Math.max(1, filterInput.page ?? 1);
  const limit = Math.min(50, Math.max(1, filterInput.limit ?? 15));

  const query: Record<string, unknown> = {};

  if (filterInput.teacherUserId) {
    const teacher = await TeacherProfileModel.findOne({ userId: filterInput.teacherUserId });
    if (!teacher) return { items: [], total: 0, page, limit };
    query.teacherProfileId = teacher._id;
  }

  if (filterInput.studentUserId) {
    const student = await StudentProfileModel.findOne({ userId: filterInput.studentUserId });
    if (!student) return { items: [], total: 0, page, limit };
    query.studentProfileId = student._id;
  }

  if (filterInput.status && filterInput.status !== "ALL") {
    query.status = filterInput.status;
  }
  if (filterInput.dateKey) {
    query.dateKey = filterInput.dateKey;
  }
  if (filterInput.flaggedOnly) {
    query.locationVerified = false;
  }

  const [records, total] = await Promise.all([
    AttendanceModel.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AttendanceModel.countDocuments(query),
  ]);

  if (records.length === 0) {
    return { items: [], total, page, limit };
  }

  const [teachers, students, sessions] = await Promise.all([
    TeacherProfileModel.find({
      _id: { $in: records.map((r) => r.teacherProfileId) },
    })
      .select("teacherId fullName")
      .lean(),
    StudentProfileModel.find({
      _id: { $in: records.map((r) => r.studentProfileId) },
    })
      .select("studentId fullName")
      .lean(),
    TuitionSessionModel.find({
      _id: { $in: records.map((r) => r.sessionId) },
    }).lean(),
  ]);

  const teacherMap = new Map(teachers.map((t) => [String(t._id), t]));
  const studentMap = new Map(students.map((s) => [String(s._id), s]));
  const sessionMap = new Map(sessions.map((s) => [String(s._id), s]));

  const items: AttendanceRecordDTO[] = records.map((r) => {
    const t = teacherMap.get(String(r.teacherProfileId));
    const s = studentMap.get(String(r.studentProfileId));
    const sess = sessionMap.get(String(r.sessionId));

    return {
      id: String(r._id),
      sessionId: String(r.sessionId),
      dateKey: r.dateKey,
      teacherId: t?.teacherId ?? "UNKNOWN",
      teacherName: t?.fullName ?? "Unknown",
      studentId: s?.studentId ?? "UNKNOWN",
      studentName: s?.fullName ?? "Unknown",
      status: r.status,
      locationVerified: r.locationVerified,
      startedAt: (sess?.startedAt ?? r.createdAt).toISOString(),
      endedAt: sess?.endedAt?.toISOString(),
      totalDurationMinutes: r.totalDurationMinutes,
      startPhotoUrl: r.startPhotoUrl,
      endPhotoUrl: r.endPhotoUrl,
      startDistanceMeters: sess?.startDistanceMeters,
      endDistanceMeters: sess?.endDistanceMeters,
      antiAbuseFlags: sess?.antiAbuseFlags ?? [],
      adminAdjusted: r.adminAdjusted,
      adjustmentReason: r.adjustmentReason,
    };
  });

  return { items, total, page, limit };
}

export async function adjustAttendanceByAdmin(
  attendanceId: string,
  input: { status: AttendanceStatus; adjustmentReason: string },
  actor: { userId: string; ipAddress?: string; userAgent?: string }
): Promise<AttendanceRecordDTO> {
  const attendance = await AttendanceModel.findById(attendanceId);
  if (!attendance) {
    throw new AppError(404, "ATTENDANCE_NOT_FOUND", "Attendance record not found.");
  }

  const previousStatus = attendance.status;
  attendance.status = input.status;
  attendance.adminAdjusted = true;
  attendance.adjustmentReason = input.adjustmentReason;
  attendance.adjustedByUserId = actor.userId as never;
  await attendance.save();

  const [teacher, student, session] = await Promise.all([
    TeacherProfileModel.findById(attendance.teacherProfileId).select("userId teacherId fullName"),
    StudentProfileModel.findById(attendance.studentProfileId).select("userId studentId fullName"),
    TuitionSessionModel.findById(attendance.sessionId),
  ]);

  const notifs = [];
  if (teacher) {
    notifs.push({
      recipientUserId: teacher.userId,
      title: "Attendance Reviewed by Admin",
      body: `Attendance for ${student?.studentId ?? "student"} (${attendance.dateKey}) changed from ${previousStatus} to ${input.status}.`,
      category: "ATTENDANCE",
    });
  }
  if (student) {
    notifs.push({
      recipientUserId: student.userId,
      title: "Attendance Updated",
      body: `Your attendance on ${attendance.dateKey} was updated to ${input.status}.`,
      category: "ATTENDANCE",
    });
  }
  if (notifs.length > 0) {
    await NotificationModel.insertMany(notifs);
  }

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: "ADMIN",
    action: "ADMIN_ATTENDANCE_CORRECTED",
    targetCollection: "attendance",
    targetDocumentId: String(attendance._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
    metadata: {
      previousStatus,
      nextStatus: input.status,
      reason: input.adjustmentReason,
    },
  });

  return {
    id: String(attendance._id),
    sessionId: String(attendance.sessionId),
    dateKey: attendance.dateKey,
    teacherId: teacher?.teacherId ?? "UNKNOWN",
    teacherName: teacher?.fullName ?? "Unknown",
    studentId: student?.studentId ?? "UNKNOWN",
    studentName: student?.fullName ?? "Unknown",
    status: attendance.status,
    locationVerified: attendance.locationVerified,
    startedAt: (session?.startedAt ?? attendance.createdAt).toISOString(),
    endedAt: session?.endedAt?.toISOString(),
    totalDurationMinutes: attendance.totalDurationMinutes,
    startPhotoUrl: attendance.startPhotoUrl,
    endPhotoUrl: attendance.endPhotoUrl,
    startDistanceMeters: session?.startDistanceMeters,
    endDistanceMeters: session?.endDistanceMeters,
    antiAbuseFlags: session?.antiAbuseFlags ?? [],
    adminAdjusted: attendance.adminAdjusted,
    adjustmentReason: attendance.adjustmentReason,
  };
}
