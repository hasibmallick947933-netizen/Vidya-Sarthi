import mongoose from "mongoose";
import { UserRole } from "@vidya-sarthi/shared";
import { AuditLogModel } from "../models";

export interface AuditInput {
  actorUserId?: string;
  actorRole?: UserRole;
  action: string;
  targetCollection?: string;
  targetDocumentId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  await AuditLogModel.create({
    actorUserId: input.actorUserId ? new mongoose.Types.ObjectId(input.actorUserId) : undefined,
    actorRole: input.actorRole,
    action: input.action,
    targetCollection: input.targetCollection,
    targetDocumentId: input.targetDocumentId,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    metadata: input.metadata,
  });
}
