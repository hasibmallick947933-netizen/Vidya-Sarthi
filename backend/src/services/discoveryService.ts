import {
  ClassLevel,
  EnrollmentRequestDTO,
  PublicTeacherSummary,
} from "@vidya-sarthi/shared";
import { PipelineStage } from "mongoose";
import { AppError } from "../middleware/errorHandler";
import {
  EnrollmentRequestModel,
  NotificationModel,
  StudentProfileModel,
  TeacherProfileDocument,
  TeacherProfileModel,
  UserModel,
} from "../models";
import { recordAuditLog } from "./auditService";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatAvailabilitySummary(
  slots: Array<{ dayOfWeek: number; startTime: string; endTime: string }> = []
): string | undefined {
  if (slots.length === 0) return undefined;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return slots
    .slice(0, 3)
    .map((s) => `${days[s.dayOfWeek] ?? "Day"} ${s.startTime}-${s.endTime}`)
    .join(", ");
}

function toPublicTeacherSummary(
  doc: Pick<
    TeacherProfileDocument,
    | "_id"
    | "teacherId"
    | "fullName"
    | "profilePhotoUrl"
    | "residentialArea"
    | "qualification"
    | "institution"
    | "teachingExperienceYears"
    | "subjects"
    | "classesTaught"
    | "preferredTeachingLocations"
    | "expectedMonthlyFee"
    | "identityVerificationStatus"
    | "availability"
  >,
  distanceMeters?: number
): PublicTeacherSummary {
  return {
    id: String(doc._id),
    teacherId: doc.teacherId,
    fullName: doc.fullName,
    profilePhotoUrl: doc.profilePhotoUrl,
    residentialArea: doc.residentialArea,
    qualification: doc.qualification,
    institution: doc.institution,
    teachingExperienceYears: doc.teachingExperienceYears,
    subjects: doc.subjects,
    classesTaught: doc.classesTaught as ClassLevel[],
    preferredTeachingLocations: doc.preferredTeachingLocations,
    expectedMonthlyFee: doc.expectedMonthlyFee,
    identityVerificationStatus: doc.identityVerificationStatus,
    availability: doc.availability ?? [],
    availabilitySummary: formatAvailabilitySummary(doc.availability),
    ...(typeof distanceMeters === "number"
      ? { distanceKm: Math.round((distanceMeters / 1000) * 100) / 100 }
      : {}),
  };
}

export async function discoverTeachers(query: {
  search?: string;
  classLevel?: number;
  classGroup?: "1-10" | "11-12";
  subject?: string;
  area?: string;
  minExperienceYears?: number;
  maxMonthlyFee?: number;
  lat?: number;
  lng?: number;
  maxDistanceKm?: number;
  sortBy?: "distance" | "fee_asc" | "fee_desc" | "experience_desc";
  page?: number;
  limit?: number;
}): Promise<{
  items: PublicTeacherSummary[];
  total: number;
  page: number;
  limit: number;
}> {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 12));
  const skip = (page - 1) * limit;

  const matchFilter: Record<string, unknown> = {
    approvalStatus: "APPROVED",
  };

  if (typeof query.classLevel === "number") {
    matchFilter.classesTaught = query.classLevel;
  } else if (query.classGroup === "11-12") {
    matchFilter.classesTaught = { $in: [11, 12] };
  } else if (query.classGroup === "1-10") {
    matchFilter.classesTaught = { $in: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] };
  }
  if (query.subject?.trim()) {
    matchFilter.subjects = new RegExp(`^${escapeRegex(query.subject.trim())}$`, "i");
  }
  if (query.area?.trim()) {
    const areaRegex = new RegExp(escapeRegex(query.area.trim()), "i");
    matchFilter.$or = [{ residentialArea: areaRegex }, { preferredTeachingLocations: areaRegex }];
  }
  if (typeof query.minExperienceYears === "number") {
    matchFilter.teachingExperienceYears = { $gte: query.minExperienceYears };
  }
  if (typeof query.maxMonthlyFee === "number") {
    matchFilter.expectedMonthlyFee = { $lte: query.maxMonthlyFee };
  }
  if (query.search?.trim()) {
    const sRegex = new RegExp(escapeRegex(query.search.trim()), "i");
    const searchOr = [
      { fullName: sRegex },
      { qualification: sRegex },
      { residentialArea: sRegex },
      { subjects: sRegex },
      { preferredTeachingLocations: sRegex },
    ];
    if (matchFilter.$or) {
      matchFilter.$and = [{ $or: matchFilter.$or }, { $or: searchOr }];
      delete matchFilter.$or;
    } else {
      matchFilter.$or = searchOr;
    }
  }

  const hasCoords = typeof query.lat === "number" && typeof query.lng === "number";

  if (hasCoords) {
    const sortStage: Record<string, 1 | -1> =
      query.sortBy === "fee_asc"
        ? { expectedMonthlyFee: 1 }
        : query.sortBy === "fee_desc"
          ? { expectedMonthlyFee: -1 }
          : query.sortBy === "experience_desc"
            ? { teachingExperienceYears: -1 }
            : { distanceMeters: 1 };

    const pipeline: PipelineStage[] = [
      {
        $geoNear: {
          near: { type: "Point", coordinates: [query.lng!, query.lat!] },
          distanceField: "distanceMeters",
          spherical: true,
          query: matchFilter,
          ...(typeof query.maxDistanceKm === "number"
            ? { maxDistance: query.maxDistanceKm * 1000 }
            : {}),
        },
      },
      { $sort: sortStage },
      {
        $project: {
          fullAddress: 0,
          phone: 0,
          email: 0,
          location: 0,
        },
      },
      {
        $facet: {
          items: [{ $skip: skip }, { $limit: limit }],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const [aggResult] = await TeacherProfileModel.aggregate(pipeline);
    const rawItems = (aggResult?.items ?? []) as Array<
      TeacherProfileDocument & { distanceMeters?: number }
    >;
    const total = aggResult?.totalCount?.[0]?.count ?? 0;

    return {
      items: rawItems.map((doc) => toPublicTeacherSummary(doc, doc.distanceMeters)),
      total,
      page,
      limit,
    };
  }

  const sortSpec: Record<string, 1 | -1> =
    query.sortBy === "fee_asc"
      ? { expectedMonthlyFee: 1 }
      : query.sortBy === "fee_desc"
        ? { expectedMonthlyFee: -1 }
        : { teachingExperienceYears: -1 };

  const [docs, total] = await Promise.all([
    TeacherProfileModel.find(matchFilter)
      .select("-fullAddress -phone -email -location")
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .lean(),
    TeacherProfileModel.countDocuments(matchFilter),
  ]);

  return {
    items: docs.map((doc) => toPublicTeacherSummary(doc as unknown as TeacherProfileDocument)),
    total,
    page,
    limit,
  };
}

export async function getPublicTeacherProfile(
  teacherId: string
): Promise<PublicTeacherSummary> {
  const doc = await TeacherProfileModel.findOne({
    teacherId: teacherId.toUpperCase(),
    approvalStatus: "APPROVED",
  })
    .select("-fullAddress -phone -email -location")
    .lean();

  if (!doc) {
    throw new AppError(404, "TEACHER_NOT_FOUND", "Approved educator profile not found.");
  }

  return toPublicTeacherSummary(doc as unknown as TeacherProfileDocument);
}

export async function submitParentTuitionRequest(
  userId: string,
  input: {
    teacherId: string;
    classLevel: number;
    subjects: string[];
    preferredTuitionTiming: string;
    notes?: string;
  },
  meta: { role: "STUDENT" | "PARENT"; ipAddress?: string; userAgent?: string }
): Promise<EnrollmentRequestDTO> {
  const teacher = await TeacherProfileModel.findOne({
    teacherId: input.teacherId.toUpperCase(),
    approvalStatus: "APPROVED",
  });
  if (!teacher) {
    throw new AppError(404, "TEACHER_NOT_FOUND", "Selected educator is not available.");
  }

  const student = await StudentProfileModel.findOne({ userId }).select("+fullAddress");
  if (!student) {
    throw new AppError(
      404,
      "STUDENT_PROFILE_NOT_FOUND",
      "Only registered students or parents with an active student profile can submit a tuition request."
    );
  }

  const duplicatePending = await EnrollmentRequestModel.findOne({
    existingStudentProfileId: student._id,
    proposedTeacherProfileId: teacher._id,
    status: "PENDING",
  });
  if (duplicatePending) {
    throw new AppError(
      409,
      "DUPLICATE_TUITION_REQUEST",
      "You already have a pending tuition request with this educator."
    );
  }

  const created = await EnrollmentRequestModel.create({
    studentName: student.fullName,
    classLevel: input.classLevel,
    subjects: input.subjects,
    parentName: student.parentName,
    parentPhone: student.parentPhone,
    studentAddress: student.fullAddress,
    residentialArea: student.residentialArea,
    preferredTuitionTiming: input.preferredTuitionTiming,
    proposedTeacherProfileId: teacher._id,
    submittedByUserId: userId,
    requestSource: "PARENT_DISCOVERY",
    existingStudentProfileId: student._id,
    monthlyFee: teacher.expectedMonthlyFee,
    notes: input.notes,
    status: "PENDING",
  });

  const admins = await UserModel.find({ role: "ADMIN", status: "ACTIVE" }).select("_id");
  if (admins.length > 0) {
    await NotificationModel.insertMany(
      admins.map((admin) => ({
        recipientUserId: admin._id,
        title: "New Parent Tuition Request",
        body: `${student.fullName} (${student.studentId}) requested tuition with ${teacher.fullName} (${teacher.teacherId}).`,
        category: "ENROLLMENT",
        metadata: { enrollmentRequestId: String(created._id) },
      }))
    );
  }

  await recordAuditLog({
    actorUserId: userId,
    actorRole: meta.role,
    action: "PARENT_TUITION_REQUEST_SUBMITTED",
    targetCollection: "enrollment_requests",
    targetDocumentId: String(created._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { teacherId: teacher.teacherId, studentId: student.studentId },
  });

  return {
    id: String(created._id),
    studentName: created.studentName,
    classLevel: created.classLevel,
    subjects: created.subjects,
    parentName: created.parentName,
    parentPhone: created.parentPhone,
    residentialArea: created.residentialArea,
    preferredTuitionTiming: created.preferredTuitionTiming,
    proposedTeacherId: teacher.teacherId,
    proposedTeacherName: teacher.fullName,
    requestSource: "PARENT_DISCOVERY",
    monthlyFee: created.monthlyFee,
    notes: created.notes,
    status: created.status,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function listMyTuitionRequests(userId: string): Promise<EnrollmentRequestDTO[]> {
  const docs = await EnrollmentRequestModel.find({ submittedByUserId: userId })
    .sort({ createdAt: -1 })
    .lean();

  const teacherIds = docs.map((d) => d.proposedTeacherProfileId);
  const teachers = await TeacherProfileModel.find({ _id: { $in: teacherIds } })
    .select("teacherId fullName")
    .lean();
  const teacherMap = new Map(teachers.map((t) => [String(t._id), t]));

  return docs.map((d) => {
    const t = teacherMap.get(String(d.proposedTeacherProfileId));
    return {
      id: String(d._id),
      studentName: d.studentName,
      classLevel: d.classLevel as ClassLevel,
      subjects: d.subjects,
      parentName: d.parentName,
      parentPhone: d.parentPhone,
      residentialArea: d.residentialArea,
      preferredTuitionTiming: d.preferredTuitionTiming,
      proposedTeacherId: t?.teacherId ?? "UNKNOWN",
      proposedTeacherName: t?.fullName,
      requestSource: d.requestSource ?? "PARENT_DISCOVERY",
      monthlyFee: d.monthlyFee,
      notes: d.notes,
      status: d.status,
      rejectionReason: d.rejectionReason,
      createdAt: new Date(d.createdAt).toISOString(),
    };
  });
}
