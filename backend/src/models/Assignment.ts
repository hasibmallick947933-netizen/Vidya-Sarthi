import mongoose, { Document, Schema } from "mongoose";

export interface AssignmentDocument extends Document {
  teacherProfileId: mongoose.Types.ObjectId;
  studentProfileId: mongoose.Types.ObjectId;
  subjects: string[];
  scheduleSummary: string;
  monthlyFee: number;
  status: "ACTIVE" | "PAUSED" | "ENDED";
  assignedByUserId: mongoose.Types.ObjectId;
  startedAt: Date;
  endedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const assignmentSchema = new Schema<AssignmentDocument>(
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
    subjects: { type: [String], required: true },
    scheduleSummary: { type: String, required: true, trim: true },
    monthlyFee: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["ACTIVE", "PAUSED", "ENDED"], default: "ACTIVE", index: true },
    assignedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
  },
  { timestamps: true, collection: "teacher_student_assignments" }
);

assignmentSchema.index(
  { teacherProfileId: 1, studentProfileId: 1 },
  { unique: true, partialFilterExpression: { status: "ACTIVE" } }
);

export const AssignmentModel =
  (mongoose.models.Assignment as mongoose.Model<AssignmentDocument>) ||
  mongoose.model<AssignmentDocument>("Assignment", assignmentSchema);
