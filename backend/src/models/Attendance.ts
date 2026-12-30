import mongoose, { Document, Schema } from "mongoose";
import { AttendanceStatus } from "@vidya-sarthi/shared";

export interface AttendanceDocument extends Document {
  sessionId: mongoose.Types.ObjectId;
  teacherProfileId: mongoose.Types.ObjectId;
  studentProfileId: mongoose.Types.ObjectId;
  dateKey: string;
  status: AttendanceStatus;
  locationVerified: boolean;
  startPhotoUrl?: string;
  endPhotoUrl?: string;
  totalDurationMinutes: number;
  adminAdjusted: boolean;
  adjustmentReason?: string;
  adjustedByUserId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceSchema = new Schema<AttendanceDocument>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "TuitionSession", required: true, unique: true },
    teacherProfileId: {
      type: Schema.Types.ObjectId,
      ref: "TeacherProfile",
      required: true,
      index: true,
    },
    studentProfileId: {
      type: Schema.Types.ObjectId,
      ref: "StudentProfile",
      required: true,
      index: true,
    },
    dateKey: { type: String, required: true, index: true },
    status: {
      type: String,
      required: true,
      enum: [
        "PRESENT",
        "ABSENT",
        "LATE",
        "EARLY_DEPARTURE",
        "SESSION_INCOMPLETE",
        "PENDING_VERIFICATION",
      ],
      default: "PENDING_VERIFICATION",
      index: true,
    },
    locationVerified: { type: Boolean, default: false },
    startPhotoUrl: { type: String },
    endPhotoUrl: { type: String },
    totalDurationMinutes: { type: Number, default: 0, min: 0 },
    adminAdjusted: { type: Boolean, default: false },
    adjustmentReason: { type: String, trim: true },
    adjustedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, collection: "attendance" }
);

attendanceSchema.index({ teacherProfileId: 1, dateKey: -1 });
attendanceSchema.index({ studentProfileId: 1, dateKey: -1 });

export const AttendanceModel =
  (mongoose.models.Attendance as mongoose.Model<AttendanceDocument>) ||
  mongoose.model<AttendanceDocument>("Attendance", attendanceSchema);
