import mongoose, { Document, Schema } from "mongoose";

export interface ParentProfileDocument extends Document {
  userId: mongoose.Types.ObjectId;
  fullName: string;
  phone: string;
  email?: string;
  studentProfileIds: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const parentProfileSchema = new Schema<ParentProfileDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    studentProfileIds: [{ type: Schema.Types.ObjectId, ref: "StudentProfile" }],
  },
  { timestamps: true, collection: "parent_profiles" }
);

export const ParentProfileModel =
  (mongoose.models.ParentProfile as mongoose.Model<ParentProfileDocument>) ||
  mongoose.model<ParentProfileDocument>("ParentProfile", parentProfileSchema);
