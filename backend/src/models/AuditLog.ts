import mongoose, { Document, Schema } from "mongoose";
import { UserRole } from "@vidya-sarthi/shared";

export interface AuditLogDocument extends Document {
  actorUserId?: mongoose.Types.ObjectId;
  actorRole?: UserRole;
  action: string;
  targetCollection?: string;
  targetDocumentId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    actorRole: { type: String, enum: ["ADMIN", "TEACHER", "STUDENT", "PARENT"] },
    action: { type: String, required: true, index: true },
    targetCollection: { type: String },
    targetDocumentId: { type: String },
    ipAddress: { type: String },
    userAgent: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "audit_logs" }
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLogModel =
  (mongoose.models.AuditLog as mongoose.Model<AuditLogDocument>) ||
  mongoose.model<AuditLogDocument>("AuditLog", auditLogSchema);
