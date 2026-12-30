import mongoose, { Document, Schema } from "mongoose";
import { ClassLevel } from "@vidya-sarthi/shared";

export interface AcademicClassDocument extends Document {
  level: ClassLevel;
  label: string;
  stream: "PRIMARY_SECONDARY" | "HIGHER_SECONDARY";
  defaultSubjectCodes: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const academicClassSchema = new Schema<AcademicClassDocument>(
  {
    level: { type: Number, required: true, unique: true, min: 1, max: 12 },
    label: { type: String, required: true, trim: true },
    stream: {
      type: String,
      enum: ["PRIMARY_SECONDARY", "HIGHER_SECONDARY"],
      required: true,
    },
    defaultSubjectCodes: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "classes" }
);

export const AcademicClassModel =
  (mongoose.models.AcademicClass as mongoose.Model<AcademicClassDocument>) ||
  mongoose.model<AcademicClassDocument>("AcademicClass", academicClassSchema);
