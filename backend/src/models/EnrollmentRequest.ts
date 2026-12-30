import mongoose, { Document, Schema } from "mongoose";
import { ClassLevel, EnrollmentStatus } from "@vidya-sarthi/shared";

export interface EnrollmentRequestDocument extends Document {
  studentName: string;
  profilePhotoUrl?: string;
  classLevel: ClassLevel;
  subjects: string[];
  parentName: string;
  parentPhone: string;
  studentAddress: string;
  residentialArea: string;
  preferredTuitionTiming: string;
  proposedTeacherProfileId: mongoose.Types.ObjectId;
  submittedByUserId: mongoose.Types.ObjectId;
  requestSource: "TEACHER_ENROLLMENT" | "PARENT_DISCOVERY";
  existingStudentProfileId?: mongoose.Types.ObjectId;
  monthlyFee: number;
  notes?: string;
  status: EnrollmentStatus;
  reviewedByUserId?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  rejectionReason?: string;
  approvedStudentProfileId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const enrollmentRequestSchema = new Schema<EnrollmentRequestDocument>(
  {
    studentName: { type: String, required: true, trim: true },
    profilePhotoUrl: { type: String, trim: true },
    classLevel: { type: Number, required: true, min: 1, max: 12 },
    subjects: { type: [String], required: true },
    parentName: { type: String, required: true, trim: true },
    parentPhone: { type: String, required: true, trim: true },
    studentAddress: { type: String, required: true, trim: true, select: false },
    residentialArea: { type: String, required: true, trim: true },
    preferredTuitionTiming: { type: String, required: true, trim: true },
    proposedTeacherProfileId: {
      type: Schema.Types.ObjectId,
      ref: "TeacherProfile",
      required: true,
      index: true,
    },
    submittedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    requestSource: {
      type: String,
      enum: ["TEACHER_ENROLLMENT", "PARENT_DISCOVERY"],
      default: "TEACHER_ENROLLMENT",
    },
    existingStudentProfileId: { type: Schema.Types.ObjectId, ref: "StudentProfile" },
    monthlyFee: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "CANCELLED"],
      default: "PENDING",
      index: true,
    },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
    approvedStudentProfileId: { type: Schema.Types.ObjectId, ref: "StudentProfile" },
  },
  { timestamps: true, collection: "enrollment_requests" }
);

enrollmentRequestSchema.index({ studentName: 1, parentPhone: 1, status: 1 });

export const EnrollmentRequestModel =
  (mongoose.models.EnrollmentRequest as mongoose.Model<EnrollmentRequestDocument>) ||
  mongoose.model<EnrollmentRequestDocument>("EnrollmentRequest", enrollmentRequestSchema);
