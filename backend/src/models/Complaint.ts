import mongoose, { Document, Schema } from "mongoose";

export interface ComplaintDocument extends Document {
  raisedByUserId: mongoose.Types.ObjectId;
  againstTeacherProfileId?: mongoose.Types.ObjectId;
  relatedStudentProfileId?: mongoose.Types.ObjectId;
  subject: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED";
  resolutionNotes?: string;
  resolvedByUserId?: mongoose.Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const complaintSchema = new Schema<ComplaintDocument>(
  {
    raisedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    againstTeacherProfileId: { type: Schema.Types.ObjectId, ref: "TeacherProfile" },
    relatedStudentProfileId: { type: Schema.Types.ObjectId, ref: "StudentProfile" },
    subject: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    priority: { type: String, enum: ["LOW", "MEDIUM", "HIGH"], default: "MEDIUM" },
    status: {
      type: String,
      enum: ["OPEN", "IN_REVIEW", "RESOLVED", "CLOSED"],
      default: "OPEN",
      index: true,
    },
    resolutionNotes: { type: String, trim: true },
    resolvedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
  },
  { timestamps: true, collection: "complaints" }
);

export const ComplaintModel =
  (mongoose.models.Complaint as mongoose.Model<ComplaintDocument>) ||
  mongoose.model<ComplaintDocument>("Complaint", complaintSchema);
