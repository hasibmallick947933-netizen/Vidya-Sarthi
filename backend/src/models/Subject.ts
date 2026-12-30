import mongoose, { Document, Schema } from "mongoose";
import { ClassLevel } from "@vidya-sarthi/shared";

export interface SubjectDocument extends Document {
  name: string;
  code: string;
  classLevels: ClassLevel[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const subjectSchema = new Schema<SubjectDocument>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    classLevels: { type: [Number], required: true, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, collection: "subjects" }
);

export const SubjectModel =
  (mongoose.models.Subject as mongoose.Model<SubjectDocument>) ||
  mongoose.model<SubjectDocument>("Subject", subjectSchema);
