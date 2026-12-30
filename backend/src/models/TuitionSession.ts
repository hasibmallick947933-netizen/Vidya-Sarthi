import mongoose, { Document, Schema } from "mongoose";
import { SessionStatus } from "@vidya-sarthi/shared";

export interface TuitionSessionDocument extends Document {
  assignmentId: mongoose.Types.ObjectId;
  teacherProfileId: mongoose.Types.ObjectId;
  studentProfileId: mongoose.Types.ObjectId;
  status: SessionStatus;
  startedAt: Date;
  endedAt?: Date;
  durationMinutes?: number;
  startLocation: {
    type: "Point";
    coordinates: [number, number];
  };
  endLocation?: {
    type: "Point";
    coordinates: [number, number];
  };
  startDistanceMeters: number;
  endDistanceMeters?: number;
  startSelfieUrl: string;
  endSelfieUrl?: string;
  antiAbuseFlags: string[];
  deviceIntegrityMeta?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const tuitionSessionSchema = new Schema<TuitionSessionDocument>(
  {
    assignmentId: { type: Schema.Types.ObjectId, ref: "Assignment", required: true },
    teacherProfileId: {
      type: Schema.Types.ObjectId,
      ref: "TeacherProfile",
      required: true,
    },
    studentProfileId: {
      type: Schema.Types.ObjectId,
      ref: "StudentProfile",
      required: true,
      index: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["STARTED", "COMPLETED", "CANCELLED", "FLAGGED"],
      default: "STARTED",
      index: true,
    },
    startedAt: { type: Date, required: true, default: Date.now },
    endedAt: { type: Date },
    durationMinutes: { type: Number, min: 0 },
    startLocation: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], required: true },
    },
    endLocation: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number] },
    },
    startDistanceMeters: { type: Number, required: true, min: 0 },
    endDistanceMeters: { type: Number, min: 0 },
    startSelfieUrl: { type: String, required: true },
    endSelfieUrl: { type: String },
    antiAbuseFlags: { type: [String], default: [] },
    deviceIntegrityMeta: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: "tuition_sessions" }
);

// Prevent duplicate active sessions for the same teacher at the database level
tuitionSessionSchema.index(
  { teacherProfileId: 1 },
  { unique: true, partialFilterExpression: { status: "STARTED" } }
);

export const TuitionSessionModel =
  (mongoose.models.TuitionSession as mongoose.Model<TuitionSessionDocument>) ||
  mongoose.model<TuitionSessionDocument>("TuitionSession", tuitionSessionSchema);
