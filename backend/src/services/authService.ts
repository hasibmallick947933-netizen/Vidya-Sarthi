import { AuthenticatedUser, UNIQUE_LOGIN_ID_REGEX } from "@vidya-sarthi/shared";
import { AppError } from "../middleware/errorHandler";
import { UserModel } from "../models";
import { recordAuditLog } from "./auditService";

export interface ResolvedLoginIdentity {
  email: string;
  uniqueLoginId: string;
  role: string;
  mustChangePassword: boolean;
}

/**
 * Resolves a user-facing identifier (TCH0001, STD0001, ADM0001, or email) to
 * the underlying Firebase email identity without exposing sensitive profile details.
 */
export async function resolveLoginIdentifier(identifier: string): Promise<ResolvedLoginIdentity> {
  const trimmed = identifier.trim();
  const isUniqueId = UNIQUE_LOGIN_ID_REGEX.test(trimmed);

  const query = isUniqueId
    ? { uniqueLoginId: trimmed.toUpperCase() }
    : { email: trimmed.toLowerCase() };

  const user = await UserModel.findOne(query).select(
    "email uniqueLoginId role status mustChangePassword"
  );

  if (!user) {
    throw new AppError(404, "IDENTITY_NOT_FOUND", "No Vidya Sarthi account matched that identifier.");
  }

  if (user.status !== "ACTIVE") {
    throw new AppError(
      403,
      "ACCOUNT_INACTIVE",
      `This account is currently ${user.status.toLowerCase()}. Please contact administration.`
    );
  }

  return {
    email: user.email,
    uniqueLoginId: user.uniqueLoginId,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}

export async function markUserLoggedIn(
  userId: string,
  meta: { ipAddress?: string; userAgent?: string }
): Promise<AuthenticatedUser> {
  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { lastLoginAt: new Date() } },
    { new: true }
  );

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User account no longer exists.");
  }

  await recordAuditLog({
    actorUserId: String(user._id),
    actorRole: user.role,
    action: "AUTH_SESSION_HYDRATED",
    targetCollection: "users",
    targetDocumentId: String(user._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return {
    id: String(user._id),
    firebaseUid: user.firebaseUid,
    uniqueLoginId: user.uniqueLoginId,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt?.toISOString(),
  };
}

export async function completeFirstLoginPasswordChange(
  userId: string,
  meta: { ipAddress?: string; userAgent?: string }
): Promise<{ mustChangePassword: false }> {
  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { mustChangePassword: false } },
    { new: true }
  );

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User account not found.");
  }

  await recordAuditLog({
    actorUserId: String(user._id),
    actorRole: user.role,
    action: "AUTH_FIRST_LOGIN_PASSWORD_CHANGED",
    targetCollection: "users",
    targetDocumentId: String(user._id),
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { mustChangePassword: false };
}
