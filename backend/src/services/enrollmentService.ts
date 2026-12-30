import crypto from "node:crypto";
import {
  AssignedStudentDetailDTO,
  AssignmentSummaryDTO,
  ClassLevel,
  EnrollmentRequestDTO,
  formatUniqueId,
  ID_PREFIX,
  StudentSelfPortalDTO,
} from "@vidya-sarthi/shared";
import { AppError } from "../middleware/errorHandler";
import {
  AssignmentModel,
  EnrollmentRequestDocument,
  EnrollmentRequestModel,
  getNextSequence,
  NotificationModel,
  ParentProfileModel,
  StudentProfileModel,
  TeacherProfileModel,
  UserModel,
} from "../models";
import { recordAuditLog } from "./auditService";
import { firebaseIdentityProvisioner, IdentityProvisioner } from "./teacherService";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function mapEnrollmentDto(
  doc: EnrollmentRequestDocument,
  includeAddress: boolean
): Promise<EnrollmentRequestDTO> {
  const [teacher, student] = await Promise.all([
    TeacherProfileModel.findById(doc.proposedTeacherProfileId).select("teacherId fullName"),
    doc.approvedStudentProfileId
      ? StudentProfileModel.findById(doc.approvedStudentProfileId).select("studentId")
      : Promise.resolve(null),
  ]);

  return {
    id: String(doc._id),
    studentName: doc.studentName,
    profilePhotoUrl: doc.profilePhotoUrl,
    classLevel: doc.classLevel,
    subjects: doc.subjects,
    parentName: doc.parentName,
    parentPhone: doc.parentPhone,
    residentialArea: doc.residentialArea,
    ...(includeAddress ? { studentAddress: doc.studentAddress } : {}),
    preferredTuitionTiming: doc.preferredTuitionTiming,
    proposedTeacherId: teacher?.teacherId ?? "UNKNOWN",
    proposedTeacherName: teacher?.fullName,
    requestSource: doc.requestSource ?? "TEACHER_ENROLLMENT",
    monthlyFee: doc.monthlyFee,
    notes: doc.notes,
    status: doc.status,
    rejectionReason: doc.rejectionReason,
    approvedStudentId: student?.studentId,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function submitEnrollmentRequest(
  input: {
    studentName: string;
    profilePhotoUrl?: string;
    classLevel: number;
    subjects: string[];
    parentName: string;
    parentPhone: string;
    studentAddress: string;
    residentialArea: string;
    preferredTuitionTiming: string;
    proposedTeacherId: string;
    monthlyFee: number;
    coordinates?: [number, number];
    notes?: string;
  },
  actor: { userId: string; role: "ADMIN" | "TEACHER"; ipAddress?: string; userAgent?: string }
): Promise<EnrollmentRequestDTO> {
  const teacher = await TeacherProfileModel.findOne({
    teacherId: input.proposedTeacherId.toUpperCase(),
  });
  if (!teacher || teacher.approvalStatus !== "APPROVED") {
    throw new AppError(
      400,
      "INVALID_PROPOSED_TEACHER",
      "Proposed teacher must be an active, approved educator."
    );
  }

  const nameRegex = new RegExp(`^${escapeRegex(input.studentName.trim())}$`, "i");
  const normalizedPhone = input.parentPhone.trim();

  const existingStudent = await StudentProfileModel.findOne({
    fullName: nameRegex,
    parentPhone: normalizedPhone,
  });
  if (existingStudent) {
    throw new AppError(
      409,
      "DUPLICATE_STUDENT",
      `A student record (${existingStudent.studentId}) already exists for this name and parent phone.`
    );
  }

  const existingPending = await EnrollmentRequestModel.findOne({
    studentName: nameRegex,
    parentPhone: normalizedPhone,
    status: "PENDING",
  });
  if (existingPending) {
    throw new AppError(
      409,
      "DUPLICATE_ENROLLMENT_REQUEST",
      "A pending enrolment request for this student already exists."
    );
  }

  const created = await EnrollmentRequestModel.create({
    studentName: input.studentName.trim(),
    ...(input.profilePhotoUrl ? { profilePhotoUrl: input.profilePhotoUrl.trim() } : {}),
    classLevel: input.classLevel,
    subjects: input.subjects,
    parentName: input.parentName.trim(),
    parentPhone: normalizedPhone,
    studentAddress: input.studentAddress.trim(),
    residentialArea: input.residentialArea.trim(),
    preferredTuitionTiming: input.preferredTuitionTiming.trim(),
    proposedTeacherProfileId: teacher._id,
    submittedByUserId: actor.userId,
    monthlyFee: input.monthlyFee,
    notes: input.notes,
    status: "PENDING",
  });

  // Notify all active admins
  const admins = await UserModel.find({ role: "ADMIN", status: "ACTIVE" }).select("_id");
  if (admins.length > 0) {
    await NotificationModel.insertMany(
      admins.map((admin) => ({
        recipientUserId: admin._id,
        title: "New Student Enrolment Request",
        body: `${input.studentName} (Class ${input.classLevel}) proposed for ${teacher.teacherId} awaits your approval.`,
        category: "ENROLLMENT",
        metadata: { enrollmentRequestId: String(created._id) },
      }))
    );
  }

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: actor.role,
    action: "ENROLLMENT_REQUEST_SUBMITTED",
    targetCollection: "enrollment_requests",
    targetDocumentId: String(created._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
    metadata: { proposedTeacherId: teacher.teacherId, classLevel: input.classLevel },
  });

  return mapEnrollmentDto(created, true);
}

export async function listMyEnrollmentRequests(userId: string): Promise<EnrollmentRequestDTO[]> {
  const docs = await EnrollmentRequestModel.find({ submittedByUserId: userId })
    .select("+studentAddress")
    .sort({ createdAt: -1 });
  return Promise.all(docs.map((d) => mapEnrollmentDto(d, true)));
}

export async function cancelMyEnrollmentRequest(
  requestId: string,
  userId: string,
  meta: { ipAddress?: string; userAgent?: string }
): Promise<EnrollmentRequestDTO> {
  const doc = await EnrollmentRequestModel.findOne({
    _id: requestId,
    submittedByUserId: userId,
  }).select("+studentAddress");

  if (!doc) {
    throw new AppError(404, "ENROLLMENT_NOT_FOUND", "Enrolment request not found.");
  }
  if (doc.status !== "PENDING") {
    throw new AppError(
      409,
      "CANNOT_CANCEL_ENROLLMENT",
      `Only PENDING requests can be cancelled (current status: ${doc.status}).`
    );
  }

  doc.status = "CANCELLED";
  await doc.save();

  await recordAuditLog({
    actorUserId: userId,
    actorRole: "TEACHER",
    action: "ENROLLMENT_REQUEST_CANCELLED",
    targetCollection: "enrollment_requests",
    targetDocumentId: String(doc._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return mapEnrollmentDto(doc, true);
}

export async function listEnrollmentsForAdmin(query: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: EnrollmentRequestDTO[]; total: number; page: number; limit: number }> {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 12));

  const filter: Record<string, unknown> = {};
  if (query.status && query.status !== "ALL") {
    filter.status = query.status;
  }
  if (query.search?.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [{ studentName: regex }, { parentName: regex }, { parentPhone: regex }];
  }

  const [docs, total] = await Promise.all([
    EnrollmentRequestModel.find(filter)
      .select("+studentAddress")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    EnrollmentRequestModel.countDocuments(filter),
  ]);

  const items = await Promise.all(docs.map((d) => mapEnrollmentDto(d, true)));
  return { items, total, page, limit };
}

export async function reviewEnrollmentByAdmin(
  requestId: string,
  input: {
    decision: "APPROVE" | "REJECT";
    rejectionReason?: string;
    studentEmail?: string;
    initialPassword?: string;
    sendInvite?: boolean;
  },
  actor: { userId: string; ipAddress?: string; userAgent?: string },
  provisioner: IdentityProvisioner = firebaseIdentityProvisioner
): Promise<{
  enrollment: EnrollmentRequestDTO;
  studentId?: string;
  studentEmail?: string;
  inviteLink?: string;
}> {
  const doc = await EnrollmentRequestModel.findById(requestId).select("+studentAddress");
  if (!doc) {
    throw new AppError(404, "ENROLLMENT_NOT_FOUND", "Enrolment request not found.");
  }
  if (doc.status !== "PENDING") {
    throw new AppError(
      409,
      "ENROLLMENT_ALREADY_REVIEWED",
      `This enrolment request has already been ${doc.status.toLowerCase()}.`
    );
  }

  if (input.decision === "REJECT") {
    doc.status = "REJECTED";
    doc.reviewedByUserId = actor.userId as never;
    doc.reviewedAt = new Date();
    doc.rejectionReason = input.rejectionReason ?? "Rejected by administration.";
    await doc.save();

    await NotificationModel.create({
      recipientUserId: doc.submittedByUserId,
      title: "Student Enrolment Rejected",
      body: `Enrolment request for ${doc.studentName} was rejected. ${doc.rejectionReason}`,
      category: "ENROLLMENT",
    });

    await recordAuditLog({
      actorUserId: actor.userId,
      actorRole: "ADMIN",
      action: "ADMIN_ENROLLMENT_REJECTED",
      targetCollection: "enrollment_requests",
      targetDocumentId: String(doc._id),
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
      metadata: { reason: doc.rejectionReason },
    });

    return { enrollment: await mapEnrollmentDto(doc, true) };
  }

  // APPROVE flow
  const teacher = await TeacherProfileModel.findById(doc.proposedTeacherProfileId);
  if (!teacher || teacher.approvalStatus !== "APPROVED") {
    throw new AppError(
      400,
      "TEACHER_NOT_ACTIVE",
      "The proposed teacher is not currently approved/active."
    );
  }

  // Handle discovery request submitted by an already-registered student/parent
  if (doc.existingStudentProfileId) {
    const existingProfile = await StudentProfileModel.findById(doc.existingStudentProfileId);
    if (!existingProfile) {
      throw new AppError(404, "STUDENT_NOT_FOUND", "Linked student profile no longer exists.");
    }

    await AssignmentModel.updateMany(
      { studentProfileId: existingProfile._id, status: "ACTIVE" },
      { $set: { status: "ENDED", endedAt: new Date() } }
    );

    await AssignmentModel.create({
      teacherProfileId: teacher._id,
      studentProfileId: existingProfile._id,
      subjects: doc.subjects,
      scheduleSummary: doc.preferredTuitionTiming,
      monthlyFee: doc.monthlyFee,
      status: "ACTIVE",
      assignedByUserId: actor.userId,
    });

    doc.status = "APPROVED";
    doc.reviewedByUserId = actor.userId as never;
    doc.reviewedAt = new Date();
    doc.approvedStudentProfileId = existingProfile._id as never;
    await doc.save();

    await NotificationModel.insertMany([
      {
        recipientUserId: teacher.userId,
        title: "New Student Assigned",
        body: `${existingProfile.fullName} (${existingProfile.studentId}) has been assigned to you.`,
        category: "ASSIGNMENT",
      },
      {
        recipientUserId: existingProfile.userId,
        title: "Tuition Request Approved",
        body: `Your tuition request with ${teacher.fullName} (${teacher.teacherId}) has been approved.`,
        category: "ENROLLMENT",
      },
    ]);

    await recordAuditLog({
      actorUserId: actor.userId,
      actorRole: "ADMIN",
      action: "ADMIN_DISCOVERY_REQUEST_APPROVED",
      targetCollection: "enrollment_requests",
      targetDocumentId: String(doc._id),
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
      metadata: { studentId: existingProfile.studentId, teacherId: teacher.teacherId },
    });

    return {
      enrollment: await mapEnrollmentDto(doc, true),
      studentId: existingProfile.studentId,
    };
  }

  const nameRegex = new RegExp(`^${escapeRegex(doc.studentName)}$`, "i");
  const duplicate = await StudentProfileModel.findOne({
    fullName: nameRegex,
    parentPhone: doc.parentPhone,
  });
  if (duplicate) {
    throw new AppError(
      409,
      "DUPLICATE_STUDENT",
      `Student ${duplicate.studentId} already exists for this name and parent phone.`
    );
  }

  const seq = await getNextSequence("STUDENT");
  const studentId = formatUniqueId(ID_PREFIX.STUDENT, seq);
  const loginEmail = (
    input.studentEmail ?? `${studentId.toLowerCase()}@students.vidyasarthi.in`
  ).toLowerCase();

  const existingEmail = await UserModel.findOne({ email: loginEmail });
  if (existingEmail) {
    throw new AppError(409, "EMAIL_ALREADY_REGISTERED", "This student email is already in use.");
  }

  const tempPassword =
    input.initialPassword ?? `VS_${crypto.randomBytes(8).toString("hex")}`;

  const fbUser = await provisioner.createUser({
    email: loginEmail,
    password: tempPassword,
    displayName: doc.studentName,
  });

  const studentUser = await UserModel.create({
    firebaseUid: fbUser.uid,
    uniqueLoginId: studentId,
    email: loginEmail,
    fullName: doc.studentName,
    phone: doc.parentPhone,
    role: "STUDENT",
    status: "ACTIVE",
    mustChangePassword: true,
    createdByUserId: actor.userId,
  });

  const studentProfile = await StudentProfileModel.create({
    userId: studentUser._id,
    studentId,
    fullName: doc.studentName,
    ...(doc.profilePhotoUrl ? { profilePhotoUrl: doc.profilePhotoUrl } : {}),
    classLevel: doc.classLevel,
    subjects: doc.subjects,
    parentName: doc.parentName,
    parentPhone: doc.parentPhone,
    residentialArea: doc.residentialArea,
    fullAddress: doc.studentAddress,
    location: { type: "Point", coordinates: [88.3639, 22.5726] },
    preferredTuitionTiming: doc.preferredTuitionTiming,
    monthlyFee: doc.monthlyFee,
  });

  // Ensure ParentProfile record exists if parent account exists or prepare future linkage
  await ParentProfileModel.findOneAndUpdate(
    { phone: doc.parentPhone },
    { $addToSet: { studentProfileIds: studentProfile._id } },
    { new: true }
  );

  await AssignmentModel.create({
    teacherProfileId: teacher._id,
    studentProfileId: studentProfile._id,
    subjects: doc.subjects,
    scheduleSummary: doc.preferredTuitionTiming,
    monthlyFee: doc.monthlyFee,
    status: "ACTIVE",
    assignedByUserId: actor.userId,
  });

  doc.status = "APPROVED";
  doc.reviewedByUserId = actor.userId as never;
  doc.reviewedAt = new Date();
  doc.approvedStudentProfileId = studentProfile._id as never;
  await doc.save();

  let inviteLink: string | undefined;
  if (input.sendInvite) {
    inviteLink = await provisioner.generatePasswordResetLink(loginEmail);
  }

  await NotificationModel.insertMany([
    {
      recipientUserId: doc.submittedByUserId,
      title: "Student Enrolment Approved",
      body: `${doc.studentName} (${studentId}) has been approved and assigned to ${teacher.teacherId}.`,
      category: "ENROLLMENT",
    },
    {
      recipientUserId: studentUser._id,
      title: "Welcome to Vidya Sarthi",
      body: `Your student account (${studentId}) is active and paired with ${teacher.fullName}.`,
      category: "ASSIGNMENT",
    },
  ]);

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: "ADMIN",
    action: "ADMIN_ENROLLMENT_APPROVED",
    targetCollection: "enrollment_requests",
    targetDocumentId: String(doc._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
    metadata: { studentId, teacherId: teacher.teacherId },
  });

  return {
    enrollment: await mapEnrollmentDto(doc, true),
    studentId,
    studentEmail: loginEmail,
    inviteLink,
  };
}

export async function createStudentByAdmin(
  input: {
    studentName: string;
    profilePhotoUrl?: string;
    classLevel: number;
    subjects: string[];
    parentName: string;
    parentPhone: string;
    studentAddress: string;
    residentialArea: string;
    preferredTuitionTiming: string;
    monthlyFee: number;
    teacherId?: string;
    studentEmail?: string;
    initialPassword?: string;
    sendInvite?: boolean;
  },
  actor: { userId: string; ipAddress?: string; userAgent?: string },
  provisioner: IdentityProvisioner = firebaseIdentityProvisioner
): Promise<{
  studentId: string;
  studentEmail: string;
  inviteLink?: string;
  assignedTeacherId?: string;
}> {
  const nameRegex = new RegExp(`^${escapeRegex(input.studentName.trim())}$`, "i");
  const normalizedPhone = input.parentPhone.trim();

  const duplicate = await StudentProfileModel.findOne({
    fullName: nameRegex,
    parentPhone: normalizedPhone,
  });
  if (duplicate) {
    throw new AppError(
      409,
      "DUPLICATE_STUDENT",
      `Student ${duplicate.studentId} already exists for this name and parent phone.`
    );
  }

  let teacher = null;
  if (input.teacherId?.trim()) {
    teacher = await TeacherProfileModel.findOne({
      teacherId: input.teacherId.trim().toUpperCase(),
    });
    if (!teacher || teacher.approvalStatus !== "APPROVED") {
      throw new AppError(
        400,
        "TEACHER_NOT_ACTIVE",
        "Selected teacher must be an active, approved educator."
      );
    }
  }

  const seq = await getNextSequence("STUDENT");
  const studentId = formatUniqueId(ID_PREFIX.STUDENT, seq);
  const loginEmail = (
    input.studentEmail ?? `${studentId.toLowerCase()}@students.vidyasarthi.in`
  ).toLowerCase();

  const existingEmail = await UserModel.findOne({ email: loginEmail });
  if (existingEmail) {
    throw new AppError(409, "EMAIL_ALREADY_REGISTERED", "This student email is already in use.");
  }

  const tempPassword =
    input.initialPassword ?? `VS_${crypto.randomBytes(8).toString("hex")}`;

  const fbUser = await provisioner.createUser({
    email: loginEmail,
    password: tempPassword,
    displayName: input.studentName.trim(),
  });

  const studentUser = await UserModel.create({
    firebaseUid: fbUser.uid,
    uniqueLoginId: studentId,
    email: loginEmail,
    fullName: input.studentName.trim(),
    phone: normalizedPhone,
    role: "STUDENT",
    status: "ACTIVE",
    mustChangePassword: true,
    createdByUserId: actor.userId,
  });

  const studentProfile = await StudentProfileModel.create({
    userId: studentUser._id,
    studentId,
    fullName: input.studentName.trim(),
    ...(input.profilePhotoUrl ? { profilePhotoUrl: input.profilePhotoUrl.trim() } : {}),
    classLevel: input.classLevel,
    subjects: input.subjects,
    parentName: input.parentName.trim(),
    parentPhone: normalizedPhone,
    residentialArea: input.residentialArea.trim(),
    fullAddress: input.studentAddress.trim(),
    location: { type: "Point", coordinates: [88.3639, 22.5726] },
    preferredTuitionTiming: input.preferredTuitionTiming.trim(),
    monthlyFee: input.monthlyFee,
  });

  await ParentProfileModel.findOneAndUpdate(
    { phone: normalizedPhone },
    { $addToSet: { studentProfileIds: studentProfile._id } },
    { new: true }
  );

  if (teacher) {
    await AssignmentModel.create({
      teacherProfileId: teacher._id,
      studentProfileId: studentProfile._id,
      subjects: input.subjects,
      scheduleSummary: input.preferredTuitionTiming.trim(),
      monthlyFee: input.monthlyFee,
      status: "ACTIVE",
      assignedByUserId: actor.userId,
    });

    await NotificationModel.create({
      recipientUserId: teacher.userId,
      title: "New Student Assigned",
      body: `${studentProfile.fullName} (${studentId}) has been assigned to you.`,
      category: "ASSIGNMENT",
    });
  }

  let inviteLink: string | undefined;
  if (input.sendInvite) {
    inviteLink = await provisioner.generatePasswordResetLink(loginEmail);
  }

  await NotificationModel.create({
    recipientUserId: studentUser._id,
    title: "Welcome to Vidya Sarthi",
    body: teacher
      ? `Your student account (${studentId}) is active and paired with ${teacher.fullName}.`
      : `Your student account (${studentId}) is now active.`,
    category: "ASSIGNMENT",
  });

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: "ADMIN",
    action: "ADMIN_STUDENT_ENROLLED",
    targetCollection: "student_profiles",
    targetDocumentId: String(studentProfile._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
    metadata: {
      studentId,
      teacherId: teacher?.teacherId,
    },
  });

  return {
    studentId,
    studentEmail: loginEmail,
    inviteLink,
    assignedTeacherId: teacher?.teacherId,
  };
}

export async function listAssignmentsForAdmin(): Promise<AssignmentSummaryDTO[]> {
  const assignments = await AssignmentModel.find({ status: "ACTIVE" }).sort({ createdAt: -1 });
  const [teachers, students] = await Promise.all([
    TeacherProfileModel.find({
      _id: { $in: assignments.map((a) => a.teacherProfileId) },
    }).select("teacherId fullName"),
    StudentProfileModel.find({
      _id: { $in: assignments.map((a) => a.studentProfileId) },
    }).select("studentId fullName classLevel"),
  ]);

  const teacherMap = new Map(teachers.map((t) => [String(t._id), t]));
  const studentMap = new Map(students.map((s) => [String(s._id), s]));

  return assignments.map((a) => {
    const t = teacherMap.get(String(a.teacherProfileId));
    const s = studentMap.get(String(a.studentProfileId));
    return {
      id: String(a._id),
      teacherId: t?.teacherId ?? "UNKNOWN",
      teacherName: t?.fullName ?? "Unknown",
      studentId: s?.studentId ?? "UNKNOWN",
      studentName: s?.fullName ?? "Unknown",
      classLevel: (s?.classLevel ?? 1) as ClassLevel,
      subjects: a.subjects,
      scheduleSummary: a.scheduleSummary,
      monthlyFee: a.monthlyFee,
      status: a.status,
      startedAt: a.startedAt.toISOString(),
    };
  });
}

export async function reassignStudentTeacher(
  assignmentId: string,
  input: {
    newTeacherId: string;
    subjects?: string[];
    scheduleSummary?: string;
    monthlyFee?: number;
  },
  actor: { userId: string; ipAddress?: string; userAgent?: string }
): Promise<AssignmentSummaryDTO> {
  const current = await AssignmentModel.findById(assignmentId);
  if (!current || current.status !== "ACTIVE") {
    throw new AppError(404, "ASSIGNMENT_NOT_FOUND", "Active assignment not found.");
  }

  const newTeacher = await TeacherProfileModel.findOne({
    teacherId: input.newTeacherId.toUpperCase(),
  });
  if (!newTeacher || newTeacher.approvalStatus !== "APPROVED") {
    throw new AppError(400, "INVALID_TEACHER", "Target teacher must be approved and active.");
  }

  const student = await StudentProfileModel.findById(current.studentProfileId);
  if (!student) {
    throw new AppError(404, "STUDENT_NOT_FOUND", "Student profile not found.");
  }

  current.status = "ENDED";
  current.endedAt = new Date();
  await current.save();

  const replacement = await AssignmentModel.create({
    teacherProfileId: newTeacher._id,
    studentProfileId: student._id,
    subjects: input.subjects ?? current.subjects,
    scheduleSummary: input.scheduleSummary ?? current.scheduleSummary,
    monthlyFee: input.monthlyFee ?? current.monthlyFee,
    status: "ACTIVE",
    assignedByUserId: actor.userId,
  });

  await NotificationModel.insertMany([
    {
      recipientUserId: newTeacher.userId,
      title: "New Student Assigned",
      body: `You have been assigned ${student.fullName} (${student.studentId}).`,
      category: "ASSIGNMENT",
    },
    {
      recipientUserId: student.userId,
      title: "Teacher Assignment Updated",
      body: `Your assigned educator is now ${newTeacher.fullName} (${newTeacher.teacherId}).`,
      category: "ASSIGNMENT",
    },
  ]);

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: "ADMIN",
    action: "ADMIN_ASSIGNMENT_REASSIGNED",
    targetCollection: "teacher_student_assignments",
    targetDocumentId: String(replacement._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
    metadata: {
      previousAssignmentId: String(current._id),
      newTeacherId: newTeacher.teacherId,
      studentId: student.studentId,
    },
  });

  return {
    id: String(replacement._id),
    teacherId: newTeacher.teacherId,
    teacherName: newTeacher.fullName,
    studentId: student.studentId,
    studentName: student.fullName,
    classLevel: student.classLevel,
    subjects: replacement.subjects,
    scheduleSummary: replacement.scheduleSummary,
    monthlyFee: replacement.monthlyFee,
    status: replacement.status,
    startedAt: replacement.startedAt.toISOString(),
  };
}

export async function listAssignedStudentsForTeacher(
  teacherUserId: string
): Promise<AssignedStudentDetailDTO[]> {
  const teacher = await TeacherProfileModel.findOne({ userId: teacherUserId });
  if (!teacher) {
    throw new AppError(404, "TEACHER_PROFILE_NOT_FOUND", "Teacher profile not found.");
  }

  const activeAssignments = await AssignmentModel.find({
    teacherProfileId: teacher._id,
    status: "ACTIVE",
  });

  if (activeAssignments.length === 0) return [];

  const students = await StudentProfileModel.find({
    _id: { $in: activeAssignments.map((a) => a.studentProfileId) },
  }).select("+fullAddress");

  const studentMap = new Map(students.map((s) => [String(s._id), s]));

  return activeAssignments
    .map((a) => {
      const s = studentMap.get(String(a.studentProfileId));
      if (!s) return null;
      return {
        studentId: s.studentId,
        fullName: s.fullName,
        ...(s.profilePhotoUrl ? { profilePhotoUrl: s.profilePhotoUrl } : {}),
        classLevel: s.classLevel,
        subjects: a.subjects,
        parentName: s.parentName,
        parentPhone: s.parentPhone,
        residentialArea: s.residentialArea,
        fullAddress: s.fullAddress,
        preferredTuitionTiming: s.preferredTuitionTiming,
        monthlyFee: a.monthlyFee,
        assignmentId: String(a._id),
        scheduleSummary: a.scheduleSummary,
      };
    })
    .filter((item): item is AssignedStudentDetailDTO => item !== null);
}

export async function getStudentPortalData(userId: string): Promise<StudentSelfPortalDTO> {
  const student = await StudentProfileModel.findOne({ userId }).select("+fullAddress");
  if (!student) {
    throw new AppError(404, "STUDENT_PROFILE_NOT_FOUND", "Student profile not found.");
  }

  const user = await UserModel.findById(userId).select("status");
  const activeAssignment = await AssignmentModel.findOne({
    studentProfileId: student._id,
    status: "ACTIVE",
  });

  let assignedTeacher: StudentSelfPortalDTO["assignedTeacher"] = null;
  if (activeAssignment) {
    // Deliberately excludes teacher's restricted fullAddress
    const teacher = await TeacherProfileModel.findById(activeAssignment.teacherProfileId);
    if (teacher) {
      assignedTeacher = {
        teacherId: teacher.teacherId,
        fullName: teacher.fullName,
        profilePhotoUrl: teacher.profilePhotoUrl,
        qualification: teacher.qualification,
        institution: teacher.institution,
        teachingExperienceYears: teacher.teachingExperienceYears,
        residentialArea: teacher.residentialArea,
        subjects: activeAssignment.subjects,
        scheduleSummary: activeAssignment.scheduleSummary,
        monthlyFee: activeAssignment.monthlyFee,
      };
    }
  }

  return {
    student: {
      id: String(student._id),
      studentId: student.studentId,
      fullName: student.fullName,
      profilePhotoUrl: student.profilePhotoUrl,
      classLevel: student.classLevel,
      subjects: student.subjects,
      parentName: student.parentName,
      parentPhone: student.parentPhone,
      residentialArea: student.residentialArea,
      fullAddress: student.fullAddress,
      preferredTiming: student.preferredTuitionTiming,
      status: user?.status ?? "ACTIVE",
      monthlyFee: student.monthlyFee,
    },
    assignedTeacher,
  };
}

export async function updateStudentProfilePhoto(
  userId: string,
  profilePhotoUrl: string,
  meta: { ipAddress?: string; userAgent?: string }
): Promise<StudentSelfPortalDTO> {
  const updated = await StudentProfileModel.findOneAndUpdate(
    { userId },
    { $set: { profilePhotoUrl: profilePhotoUrl.trim() } },
    { new: true }
  );
  if (!updated) {
    throw new AppError(404, "STUDENT_PROFILE_NOT_FOUND", "Student profile not found.");
  }

  await recordAuditLog({
    actorUserId: userId,
    actorRole: "STUDENT",
    action: "STUDENT_PROFILE_PHOTO_UPDATED",
    targetCollection: "student_profiles",
    targetDocumentId: String(updated._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return getStudentPortalData(userId);
}
