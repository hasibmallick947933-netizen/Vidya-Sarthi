import { AdminAnalyticsDTO, ClassLevel, ComplaintDTO } from "@vidya-sarthi/shared";
import { AppError } from "../middleware/errorHandler";
import {
  AttendanceModel,
  ComplaintDocument,
  ComplaintModel,
  NotificationModel,
  PaymentModel,
  StudentProfileModel,
  SubjectModel,
  TeacherProfileModel,
  UserModel,
} from "../models";
import { recordAuditLog } from "./auditService";
import { dispatchNotification } from "./notificationService";

async function mapComplaint(doc: ComplaintDocument): Promise<ComplaintDTO> {
  const user = await UserModel.findById(doc.raisedByUserId)
    .select("fullName uniqueLoginId")
    .lean();
  return {
    id: String(doc._id),
    raisedByName: user?.fullName ?? "User",
    raisedByLoginId: user?.uniqueLoginId ?? "UNKNOWN",
    subject: doc.subject,
    description: doc.description,
    priority: doc.priority,
    status: doc.status,
    resolutionNotes: doc.resolutionNotes,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function submitComplaint(
  actor: { userId: string; role: "STUDENT" | "PARENT" | "TEACHER"; ipAddress?: string; userAgent?: string },
  input: {
    subject: string;
    description: string;
    priority: "LOW" | "MEDIUM" | "HIGH";
    againstTeacherId?: string;
  }
): Promise<ComplaintDTO> {
  let teacherProfileId;
  if (input.againstTeacherId) {
    const t = await TeacherProfileModel.findOne({
      teacherId: input.againstTeacherId.toUpperCase(),
    });
    if (t) teacherProfileId = t._id;
  }

  const student = await StudentProfileModel.findOne({ userId: actor.userId }).select("_id");

  const created = await ComplaintModel.create({
    raisedByUserId: actor.userId,
    againstTeacherProfileId: teacherProfileId,
    relatedStudentProfileId: student?._id,
    subject: input.subject,
    description: input.description,
    priority: input.priority,
    status: "OPEN",
  });

  const admins = await UserModel.find({ role: "ADMIN", status: "ACTIVE" }).select("_id");
  await dispatchNotification({
    recipientUserIds: admins.map((a) => String(a._id)),
    title: `New ${input.priority} Support Complaint`,
    body: input.subject,
    category: "COMPLAINT",
    metadata: { complaintId: String(created._id) },
  });

  await recordAuditLog({
    actorUserId: actor.userId,
    actorRole: actor.role,
    action: "COMPLAINT_SUBMITTED",
    targetCollection: "complaints",
    targetDocumentId: String(created._id),
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  return mapComplaint(created);
}

export async function listMyComplaints(userId: string): Promise<ComplaintDTO[]> {
  const docs = await ComplaintModel.find({ raisedByUserId: userId }).sort({ createdAt: -1 });
  return Promise.all(docs.map(mapComplaint));
}

export async function listAllComplaintsForAdmin(status?: string): Promise<ComplaintDTO[]> {
  const filter = status && status !== "ALL" ? { status } : {};
  const docs = await ComplaintModel.find(filter).sort({ createdAt: -1 }).limit(50);
  return Promise.all(docs.map(mapComplaint));
}

export async function resolveComplaintByAdmin(
  adminUserId: string,
  complaintId: string,
  input: {
    status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED";
    resolutionNotes: string;
  },
  meta: { ipAddress?: string; userAgent?: string }
): Promise<ComplaintDTO> {
  const doc = await ComplaintModel.findByIdAndUpdate(
    complaintId,
    {
      $set: {
        status: input.status,
        resolutionNotes: input.resolutionNotes,
        resolvedByUserId: adminUserId,
        resolvedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!doc) {
    throw new AppError(404, "COMPLAINT_NOT_FOUND", "Complaint not found.");
  }

  await dispatchNotification({
    recipientUserIds: [String(doc.raisedByUserId)],
    title: `Support Ticket ${input.status}`,
    body: `${doc.subject}: ${input.resolutionNotes}`,
    category: "COMPLAINT",
  });

  await recordAuditLog({
    actorUserId: adminUserId,
    actorRole: "ADMIN",
    action: "ADMIN_COMPLAINT_UPDATED",
    targetCollection: "complaints",
    targetDocumentId: String(doc._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { status: input.status },
  });

  return mapComplaint(doc);
}

export async function upsertSubjectByAdmin(
  adminUserId: string,
  input: { name: string; code: string; classLevels: number[]; isActive: boolean },
  meta: { ipAddress?: string; userAgent?: string }
) {
  const subject = await SubjectModel.findOneAndUpdate(
    { code: input.code.toUpperCase() },
    {
      $set: {
        name: input.name,
        code: input.code.toUpperCase(),
        classLevels: input.classLevels as ClassLevel[],
        isActive: input.isActive,
      },
    },
    { upsert: true, new: true }
  );

  await recordAuditLog({
    actorUserId: adminUserId,
    actorRole: "ADMIN",
    action: "ADMIN_SUBJECT_UPSERTED",
    targetCollection: "subjects",
    targetDocumentId: String(subject._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { code: subject.code, isActive: subject.isActive },
  });

  return subject;
}

export async function getAdminAnalytics(adminUserId: string): Promise<AdminAnalyticsDTO> {
  const [attAgg, payAgg, openComplaints, unreadAdminNotifications] = await Promise.all([
    AttendanceModel.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    PaymentModel.aggregate([
      {
        $group: {
          _id: "$billingMonth",
          collected: {
            $sum: { $cond: [{ $eq: ["$status", "PAID"] }, "$amount", 0] },
          },
          pending: {
            $sum: {
              $cond: [{ $in: ["$status", ["PENDING", "OVERDUE"]] }, "$amount", 0],
            },
          },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 6 },
    ]),
    ComplaintModel.countDocuments({ status: { $in: ["OPEN", "IN_REVIEW"] } }),
    NotificationModel.countDocuments({ recipientUserId: adminUserId, isRead: false }),
  ]);

  return {
    attendanceBreakdown: attAgg.map((row) => ({
      status: String(row._id),
      count: Number(row.count),
    })),
    monthlyRevenueTrend: payAgg.map((row) => ({
      billingMonth: String(row._id),
      collected: Number(row.collected),
      pending: Number(row.pending),
    })),
    openComplaints,
    unreadAdminNotifications,
  };
}
