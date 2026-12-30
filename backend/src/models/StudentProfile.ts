import mongoose, { Document, Schema } from "mongoose";
import { ClassLevel } from "@vidya-sarthi/shared";

export interface StudentProfileDocument extends Document {
  userId: mongoose.Types.ObjectId;
  parentId?: mongoose.Types.ObjectId;
  studentId: string;
  fullName: string;
  profilePhotoUrl?: string;
  classLevel: ClassLevel;
  subjects: string[];
  parentName: string;
  parentPhone: string;
  residentialArea: string;
  /** Restricted PII: only visible to assigned teachers & admin. */
  fullAddress: string;
  location: {
    type: "Point";
    coordinates: [number, number];
  };
  preferredTuitionTiming: string;
  monthlyFee: number;
  createdAt: Date;
  updatedAt: Date;
}

const studentProfileSchema = new Schema<StudentProfileDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    parentId: { type: Schema.Types.ObjectId, ref: "ParentProfile", index: true },
    studentId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    profilePhotoUrl: { type: String, trim: true },
    classLevel: { type: Number, required: true, min: 1, max: 12, index: true },
    subjects: { type: [String], required: true },
    parentName: { type: String, required: true, trim: true },
    parentPhone: { type: String, required: true, trim: true, index: true },
    residentialArea: { type: String, required: true, trim: true },
    fullAddress: { type: String, required: true, trim: true, select: false },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [0, 0] },
    },
    preferredTuitionTiming: { type: String, required: true, trim: true },
    monthlyFee: { type: Number, required: true, min: 0 },
  },
  { timestamps: true, collection: "student_profiles" }
);

studentProfileSchema.index({ location: "2dsphere" });
studentProfileSchema.index({ fullName: 1, parentPhone: 1 }, { unique: true });

export const StudentProfileModel =
  (mongoose.models.StudentProfile as mongoose.Model<StudentProfileDocument>) ||
  mongoose.model<StudentProfileDocument>("StudentProfile", studentProfileSchema);
