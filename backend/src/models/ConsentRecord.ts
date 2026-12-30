import mongoose, { Document, Schema } from "mongoose";

export interface ConsentRecordDocument extends Document {
  teacherProfileId: mongoose.Types.ObjectId;
  studentProfileId: mongoose.Types.ObjectId;
  parentUserId?: mongoose.Types.ObjectId;
  teacherConsented: boolean;
  parentGuardianConsented: boolean;
  studentAssented: boolean;
  allowParentPlayback: boolean;
  grantedAt?: Date;
  revokedAt?: Date;
  status: "ACTIVE" | "REVOKED";
  createdAt: Date;
  updatedAt: Date;
}

const consentRecordSchema = new Schema<ConsentRecordDocument>(
  {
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
    parentUserId: { type: Schema.Types.ObjectId, ref: "User" },
    teacherConsented: { type: Boolean, required: true, default: false },
    parentGuardianConsented: { type: Boolean, required: true, default: false },
    studentAssented: { type: Boolean, required: true, default: false },
    allowParentPlayback: { type: Boolean, required: true, default: false },
    grantedAt: { type: Date },
    revokedAt: { type: Date },
    status: { type: String, enum: ["ACTIVE", "REVOKED"], default: "ACTIVE", index: true },
  },
  { timestamps: true, collection: "consent_records" }
);

consentRecordSchema.index(
  { teacherProfileId: 1, studentProfileId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "ACTIVE" } }
);

export const ConsentRecordModel =
  (mongoose.models.ConsentRecord as mongoose.Model<ConsentRecordDocument>) ||
  mongoose.model<ConsentRecordDocument>("ConsentRecord", consentRecordSchema);
