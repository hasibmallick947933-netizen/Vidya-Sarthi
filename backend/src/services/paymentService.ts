import crypto from "node:crypto";
import { PaymentStatus, PaymentSummary, UserRole } from "@vidya-sarthi/shared";
import { AppError } from "../middleware/errorHandler";
import {
  getNextSequence,
  PaymentDocument,
  PaymentModel,
  StudentProfileModel,
} from "../models";
import { recordAuditLog } from "./auditService";
import { dispatchNotification } from "./notificationService";

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  const expected = crypto
    .createHmac("sha256", params.secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(params.signature));
}

async function mapPaymentSummary(doc: PaymentDocument): Promise<PaymentSummary> {
  const student = await StudentProfileModel.findById(doc.studentProfileId)
    .select("studentId fullName")
    .lean();
  return {
    id: String(doc._id),
    studentId: student?.studentId ?? "UNKNOWN",
    studentName: student?.fullName,
    billingMonth: doc.billingMonth,
    amount: doc.amount,
    status: doc.status,
    provider: doc.provider,
    paidAt: doc.paidAt?.toISOString(),
    receiptNumber: doc.receiptNumber,
    notes: doc.notes,
  };
}

export async function createPaymentInvoice(
  adminUserId: string,
  input: { studentId: string; billingMonth: string; amount: number; notes?: string },
  meta: { ipAddress?: string; userAgent?: string }
): Promise<PaymentSummary> {
  const student = await StudentProfileModel.findOne({
    studentId: input.studentId.toUpperCase(),
  });
  if (!student) {
    throw new AppError(404, "STUDENT_NOT_FOUND", `Student ${input.studentId} not found.`);
  }

  const existing = await PaymentModel.findOne({
    studentProfileId: student._id,
    billingMonth: input.billingMonth,
  });
  if (existing) {
    throw new AppError(
      409,
      "INVOICE_ALREADY_EXISTS",
      `Fee invoice for ${student.studentId} in ${input.billingMonth} already exists.`
    );
  }

  const created = await PaymentModel.create({
    studentProfileId: student._id,
    billingMonth: input.billingMonth,
    amount: input.amount,
    status: "PENDING",
    provider: "MANUAL",
    notes: input.notes,
  });

  await dispatchNotification({
    recipientUserIds: [String(student.userId)],
    title: `Tuition Fee Invoice (${input.billingMonth})`,
    body: `Monthly fee invoice of ₹${input.amount} generated for ${input.billingMonth}.`,
    category: "PAYMENT",
  });

  await recordAuditLog({
    actorUserId: adminUserId,
    actorRole: "ADMIN",
    action: "ADMIN_PAYMENT_INVOICE_CREATED",
    targetCollection: "payments",
    targetDocumentId: String(created._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { studentId: student.studentId, billingMonth: input.billingMonth, amount: input.amount },
  });

  return mapPaymentSummary(created);
}

export async function updatePaymentStatusByAdmin(
  adminUserId: string,
  paymentId: string,
  input: {
    status: PaymentStatus;
    provider: "MANUAL" | "RAZORPAY";
    providerPaymentId?: string;
    notes?: string;
  },
  meta: { ipAddress?: string; userAgent?: string }
): Promise<PaymentSummary> {
  const payment = await PaymentModel.findById(paymentId);
  if (!payment) {
    throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment record not found.");
  }

  if (input.status === "PAID" && input.provider === "RAZORPAY" && !input.providerPaymentId) {
    throw new AppError(
      400,
      "PAYMENT_NOT_VERIFIED",
      "Razorpay payments cannot be marked PAID without a verified providerPaymentId."
    );
  }

  payment.status = input.status;
  payment.provider = input.provider;
  if (input.providerPaymentId) payment.providerPaymentId = input.providerPaymentId;
  if (input.notes) payment.notes = input.notes;

  if (input.status === "PAID") {
    payment.verifiedByUserId = adminUserId as never;
    payment.paidAt = payment.paidAt ?? new Date();
    if (!payment.receiptNumber) {
      const seq = await getNextSequence("RECEIPT");
      payment.receiptNumber = `VS-RCPT-${String(seq).padStart(4, "0")}`;
    }
  }
  await payment.save();

  const student = await StudentProfileModel.findById(payment.studentProfileId);
  if (student) {
    await dispatchNotification({
      recipientUserIds: [String(student.userId)],
      title: `Payment Status: ${input.status}`,
      body:
        input.status === "PAID"
          ? `Fee payment of ₹${payment.amount} (${payment.billingMonth}) verified. Receipt: ${payment.receiptNumber}.`
          : `Fee record for ${payment.billingMonth} updated to ${input.status}.`,
      category: "PAYMENT",
    });
  }

  await recordAuditLog({
    actorUserId: adminUserId,
    actorRole: "ADMIN",
    action: "ADMIN_PAYMENT_STATUS_UPDATED",
    targetCollection: "payments",
    targetDocumentId: String(payment._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { status: input.status, receiptNumber: payment.receiptNumber },
  });

  return mapPaymentSummary(payment);
}

export async function listPaymentsForAdmin(query: {
  billingMonth?: string;
  status?: string;
}): Promise<PaymentSummary[]> {
  const filter: Record<string, unknown> = {};
  if (query.billingMonth) filter.billingMonth = query.billingMonth;
  if (query.status && query.status !== "ALL") filter.status = query.status;

  const docs = await PaymentModel.find(filter).sort({ billingMonth: -1, createdAt: -1 }).limit(50);
  return Promise.all(docs.map(mapPaymentSummary));
}

export async function listPaymentsForStudent(userId: string): Promise<PaymentSummary[]> {
  const student = await StudentProfileModel.findOne({ userId });
  if (!student) return [];

  const docs = await PaymentModel.find({ studentProfileId: student._id }).sort({
    billingMonth: -1,
  });
  return Promise.all(docs.map(mapPaymentSummary));
}

export async function getPaymentReceipt(
  paymentId: string,
  actor: { userId: string; role: UserRole }
): Promise<{
  receiptNumber: string;
  studentId: string;
  studentName: string;
  parentName: string;
  billingMonth: string;
  amount: number;
  status: PaymentStatus;
  paidAt?: string;
  provider: string;
}> {
  const payment = await PaymentModel.findById(paymentId);
  if (!payment) {
    throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment record not found.");
  }

  const student = await StudentProfileModel.findById(payment.studentProfileId);
  if (!student) {
    throw new AppError(404, "STUDENT_NOT_FOUND", "Student profile not found.");
  }

  if (actor.role !== "ADMIN" && String(student.userId) !== actor.userId) {
    throw new AppError(403, "FORBIDDEN", "You can only access your own payment receipts.");
  }

  if (payment.status !== "PAID" || !payment.receiptNumber) {
    throw new AppError(400, "RECEIPT_UNAVAILABLE", "Receipt is only generated after payment verification.");
  }

  return {
    receiptNumber: payment.receiptNumber,
    studentId: student.studentId,
    studentName: student.fullName,
    parentName: student.parentName,
    billingMonth: payment.billingMonth,
    amount: payment.amount,
    status: payment.status,
    paidAt: payment.paidAt?.toISOString(),
    provider: payment.provider,
  };
}

export async function getMonthlyCollectionReport(billingMonth?: string) {
  const match = billingMonth ? { billingMonth } : {};
  const rows = await PaymentModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: { billingMonth: "$billingMonth", status: "$status" },
        totalAmount: { $sum: "$amount" },
        count: { $sum: 1 },
      },
    },
    { $sort: { "_id.billingMonth": -1 } },
  ]);
  return rows;
}
