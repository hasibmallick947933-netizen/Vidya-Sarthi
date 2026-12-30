import mongoose, { Document, Schema } from "mongoose";
import { AccountStatus, UserRole } from "@vidya-sarthi/shared";

export interface UserDocument extends Document {
  firebaseUid: string;
  uniqueLoginId: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  status: AccountStatus;
  mustChangePassword: boolean;
  fcmTokens: string[];
  createdByUserId?: mongoose.Types.ObjectId;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    firebaseUid: { type: String, required: true, unique: true, trim: true },
    uniqueLoginId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    role: {
      type: String,
      required: true,
      enum: ["ADMIN", "TEACHER", "STUDENT", "PARENT"],
      index: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["PENDING", "ACTIVE", "SUSPENDED", "REJECTED", "DEACTIVATED"],
      default: "ACTIVE",
      index: true,
    },
    mustChangePassword: { type: Boolean, required: true, default: false },
    fcmTokens: { type: [String], default: [] },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, collection: "users" }
);

userSchema.index({ role: 1, status: 1 });

export const UserModel =
  (mongoose.models.User as mongoose.Model<UserDocument>) ||
  mongoose.model<UserDocument>("User", userSchema);
