import mongoose, { Document, Schema } from "mongoose";

export interface NotificationDocument extends Document {
  recipientUserId: mongoose.Types.ObjectId;
  title: string;
  body: string;
  category:
    | "ENROLLMENT"
    | "ATTENDANCE"
    | "ASSIGNMENT"
    | "SCHEDULE"
    | "PAYMENT"
    | "COMPLAINT"
    | "SYSTEM";
  isRead: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<NotificationDocument>(
  {
    recipientUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ["ENROLLMENT", "ATTENDANCE", "ASSIGNMENT", "SCHEDULE", "PAYMENT", "COMPLAINT", "SYSTEM"],
    },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: "notifications" }
);

notificationSchema.index({ recipientUserId: 1, isRead: 1, createdAt: -1 });

export const NotificationModel =
  (mongoose.models.Notification as mongoose.Model<NotificationDocument>) ||
  mongoose.model<NotificationDocument>("Notification", notificationSchema);
