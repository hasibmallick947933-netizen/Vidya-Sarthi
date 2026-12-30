import mongoose, { Document, Schema } from "mongoose";
import { PaymentStatus } from "@vidya-sarthi/shared";

export interface PaymentDocument extends Document {
  studentProfileId: mongoose.Types.ObjectId;
  teacherProfileId?: mongoose.Types.ObjectId;
  billingMonth: string; // YYYY-MM
  amount: number;
  status: PaymentStatus;
  provider: "MANUAL" | "RAZORPAY";
  providerOrderId?: string;
  providerPaymentId?: string;
  verifiedByUserId?: mongoose.Types.ObjectId;
  paidAt?: Date;
  receiptNumber?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<PaymentDocument>(
  {
    studentProfileId: {
      type: Schema.Types.ObjectId,
      ref: "StudentProfile",
      required: true,
      index: true,
    },
    teacherProfileId: { type: Schema.Types.ObjectId, ref: "TeacherProfile" },
    billingMonth: { type: String, required: true, match: /^\d{4}-\d{2}$/, index: true },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      required: true,
      enum: ["PENDING", "PAID", "OVERDUE", "WAIVED"],
      default: "PENDING",
      index: true,
    },
    provider: { type: String, enum: ["MANUAL", "RAZORPAY"], default: "MANUAL" },
    providerOrderId: { type: String },
    providerPaymentId: { type: String },
    verifiedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    paidAt: { type: Date },
    receiptNumber: { type: String, unique: true, sparse: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true, collection: "payments" }
);

paymentSchema.index({ studentProfileId: 1, billingMonth: 1 }, { unique: true });

export const PaymentModel =
  (mongoose.models.Payment as mongoose.Model<PaymentDocument>) ||
  mongoose.model<PaymentDocument>("Payment", paymentSchema);
