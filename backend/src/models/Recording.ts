import mongoose, { Document, Schema } from "mongoose";

export interface RecordingDocument extends Document {
  sessionId: mongoose.Types.ObjectId;
  teacherProfileId: mongoose.Types.ObjectId;
  studentProfileId: mongoose.Types.ObjectId;
  consentRecordId: mongoose.Types.ObjectId;
  audioUrl: string;
  cloudinaryPublicId: string;
  durationSeconds: number;
  allowStudentParentAccess: boolean;
  retentionExpiresAt: Date;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const recordingSchema = new Schema<RecordingDocument>(
  {
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: "TuitionSession",
      required: true,
      index: true,
    },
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
    consentRecordId: {
      type: Schema.Types.ObjectId,
      ref: "ConsentRecord",
      required: true,
    },
    audioUrl: { type: String, required: true },
    cloudinaryPublicId: { type: String, required: true },
    durationSeconds: { type: Number, required: true, min: 0 },
    allowStudentParentAccess: { type: Boolean, default: false },
    retentionExpiresAt: { type: Date, required: true, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true, collection: "recordings" }
);

export const RecordingModel =
  (mongoose.models.Recording as mongoose.Model<RecordingDocument>) ||
  mongoose.model<RecordingDocument>("Recording", recordingSchema);
