import mongoose, { Document, Schema } from "mongoose";
import { ClassLevel, IdentityVerificationStatus } from "@vidya-sarthi/shared";

export interface TeacherProfileDocument extends Document {
  userId: mongoose.Types.ObjectId;
  teacherId: string;
  fullName: string;
  profilePhotoUrl?: string;
  dateOfBirth?: Date;
  gender?: "FEMALE" | "MALE" | "NON_BINARY" | "PREFER_NOT_TO_SAY";
  phone: string;
  email: string;
  residentialArea: string;
  /** Restricted PII: excluded by default in queries unless explicitly selected for admin. */
  fullAddress: string;
  location: {
    type: "Point";
    coordinates: [number, number];
  };
  qualification: string;
  institution: string;
  teachingExperienceYears: number;
  subjects: string[];
  classesTaught: ClassLevel[];
  preferredTeachingLocations: string[];
  availability: Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
  }>;
  expectedMonthlyFee: number;
  identityVerificationStatus: IdentityVerificationStatus;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  createdAt: Date;
  updatedAt: Date;
}

const teacherProfileSchema = new Schema<TeacherProfileDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    teacherId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    profilePhotoUrl: { type: String, trim: true },
    dateOfBirth: { type: Date },
    gender: {
      type: String,
      enum: ["FEMALE", "MALE", "NON_BINARY", "PREFER_NOT_TO_SAY"],
    },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    residentialArea: { type: String, required: true, trim: true, index: true },
    fullAddress: { type: String, required: true, trim: true, select: false },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        default: [0, 0],
      },
    },
    qualification: { type: String, required: true, trim: true },
    institution: { type: String, required: true, trim: true },
    teachingExperienceYears: { type: Number, required: true, min: 0 },
    subjects: { type: [String], required: true, index: true },
    classesTaught: { type: [Number], required: true, index: true },
    preferredTeachingLocations: { type: [String], default: [] },
    availability: {
      type: [
        {
          dayOfWeek: { type: Number, min: 0, max: 6, required: true },
          startTime: { type: String, required: true },
          endTime: { type: String, required: true },
        },
      ],
      default: [],
    },
    expectedMonthlyFee: { type: Number, required: true, min: 0, index: true },
    identityVerificationStatus: {
      type: String,
      enum: ["UNVERIFIED", "PENDING_REVIEW", "VERIFIED", "REJECTED"],
      default: "PENDING_REVIEW",
    },
    approvalStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"],
      default: "PENDING",
      index: true,
    },
  },
  { timestamps: true, collection: "teacher_profiles" }
);

teacherProfileSchema.index({ location: "2dsphere" });
teacherProfileSchema.index({ approvalStatus: 1, subjects: 1 });
teacherProfileSchema.index({ approvalStatus: 1, classesTaught: 1 });

export const TeacherProfileModel =
  (mongoose.models.TeacherProfile as mongoose.Model<TeacherProfileDocument>) ||
  mongoose.model<TeacherProfileDocument>("TeacherProfile", teacherProfileSchema);
