import { Router } from "express";
import {
  adminAccountStatusSchema,
  adminPasswordRecoverySchema,
  PERMISSIONS,
} from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import { NotificationModel, UserModel } from "../models";
import { recordAuditLog } from "../services/auditService";
import {
  firebaseIdentityProvisioner,
  IdentityProvisioner,
} from "../services/teacherService";

export function createAdminUsersRouter(
  verifyToken?: FirebaseTokenVerifier,
  provisioner: IdentityProvisioner = firebaseIdentityProvisioner
): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth, requireRoles("ADMIN"), requirePermission(PERMISSIONS.ACCOUNT_MANAGE));

  router.post(
    "/:loginId/reset-password",
    validateBody(adminPasswordRecoverySchema),
    async (req, res, next) => {
      try {
        const loginId = String(req.params.loginId ?? "").toUpperCase();
        const user = await UserModel.findOne({ uniqueLoginId: loginId });
        if (!user) {
          throw new AppError(404, "USER_NOT_FOUND", `Account ${loginId} was not found.`);
        }

        const { newPassword, requireChangeOnNextLogin } = req.body as {
          newPassword?: string;
          requireChangeOnNextLogin: boolean;
        };

        if (newPassword) {
          await provisioner.setPassword(user.firebaseUid, newPassword);
          user.mustChangePassword = requireChangeOnNextLogin;
          await user.save();

          await NotificationModel.create({
            recipientUserId: user._id,
            title: "Password Reset by Administration",
            body: requireChangeOnNextLogin
              ? "An administrator set a temporary password for your account. You will be asked to change it on next sign-in."
              : "Your account password was updated by administration.",
            category: "SYSTEM",
          });

          await recordAuditLog({
            actorUserId: req.authUser!.id,
            actorRole: "ADMIN",
            action: "ADMIN_USER_PASSWORD_SET",
            targetCollection: "users",
            targetDocumentId: String(user._id),
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
            metadata: { loginId, requireChangeOnNextLogin },
          });

          res.json({
            success: true,
            data: {
              loginId,
              email: user.email,
              mode: "DIRECT_PASSWORD_SET",
              mustChangePassword: user.mustChangePassword,
            },
            message: `Temporary password updated for ${loginId}.`,
          });
          return;
        }

        const resetLink = await provisioner.generatePasswordResetLink(user.email);
        await recordAuditLog({
          actorUserId: req.authUser!.id,
          actorRole: "ADMIN",
          action: "ADMIN_USER_RESET_LINK_GENERATED",
          targetCollection: "users",
          targetDocumentId: String(user._id),
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
          metadata: { loginId },
        });

        res.json({
          success: true,
          data: {
            loginId,
            email: user.email,
            mode: "RESET_LINK",
            resetLink,
          },
          message: `Password reset link generated for ${loginId}.`,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/:loginId/status",
    validateBody(adminAccountStatusSchema),
    async (req, res, next) => {
      try {
        const loginId = String(req.params.loginId ?? "").toUpperCase();
        if (loginId === req.authUser!.uniqueLoginId) {
          throw new AppError(400, "CANNOT_MODIFY_SELF", "You cannot deactivate your own admin account.");
        }

        const user = await UserModel.findOneAndUpdate(
          { uniqueLoginId: loginId },
          { $set: { status: req.body.status } },
          { new: true }
        );
        if (!user) {
          throw new AppError(404, "USER_NOT_FOUND", `Account ${loginId} was not found.`);
        }

        await provisioner.disableUser(user.firebaseUid, req.body.status !== "ACTIVE");

        await recordAuditLog({
          actorUserId: req.authUser!.id,
          actorRole: "ADMIN",
          action: "ADMIN_USER_STATUS_UPDATED",
          targetCollection: "users",
          targetDocumentId: String(user._id),
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
          metadata: { loginId, status: req.body.status, reason: req.body.reason },
        });

        res.json({
          success: true,
          data: { loginId: user.uniqueLoginId, status: user.status },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
