import { Router } from "express";
import {
  adminPasswordRecoverySchema,
  createTeacherSchema,
  PERMISSIONS,
  updateTeacherAdminSchema,
  updateTeacherStatusSchema,
} from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import {
  createTeacherAccount,
  firebaseIdentityProvisioner,
  IdentityProvisioner,
  listTeachersForAdmin,
  updateTeacherDetailsByAdmin,
  updateTeacherStatusByAdmin,
} from "../services/teacherService";
import { UserModel } from "../models";
import { AppError } from "../middleware/errorHandler";
import { recordAuditLog } from "../services/auditService";

export function createAdminTeachersRouter(
  verifyToken?: FirebaseTokenVerifier,
  provisioner: IdentityProvisioner = firebaseIdentityProvisioner
): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth, requireRoles("ADMIN"));

  router.get(
    "/",
    requirePermission(PERMISSIONS.TEACHER_VIEW_ALL),
    async (req, res, next) => {
      try {
        const result = await listTeachersForAdmin({
          search: typeof req.query.search === "string" ? req.query.search : undefined,
          approvalStatus:
            typeof req.query.approvalStatus === "string" ? req.query.approvalStatus : undefined,
          subject: typeof req.query.subject === "string" ? req.query.subject : undefined,
          page: typeof req.query.page === "string" ? Number(req.query.page) : 1,
          limit: typeof req.query.limit === "string" ? Number(req.query.limit) : 10,
        });
        res.json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/",
    requirePermission(PERMISSIONS.TEACHER_CREATE),
    validateBody(createTeacherSchema),
    async (req, res, next) => {
      try {
        const created = await createTeacherAccount(
          req.body,
          {
            userId: req.authUser!.id,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          },
          provisioner
        );
        res.status(201).json({
          success: true,
          data: created,
          message: `Teacher account ${created.teacher.teacherId} created successfully.`,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/:teacherId",
    requirePermission(PERMISSIONS.TEACHER_EDIT_ANY),
    validateBody(updateTeacherAdminSchema),
    async (req, res, next) => {
      try {
        const teacherId = String(req.params.teacherId ?? "");
        const updated = await updateTeacherDetailsByAdmin(teacherId, req.body, {
          userId: req.authUser!.id,
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.json({ success: true, data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/:teacherId/status",
    requirePermission(PERMISSIONS.TEACHER_APPROVE_OR_REJECT),
    validateBody(updateTeacherStatusSchema),
    async (req, res, next) => {
      try {
        const teacherId = String(req.params.teacherId ?? "");
        const updated = await updateTeacherStatusByAdmin(
          teacherId,
          req.body.approvalStatus,
          req.body.reason,
          {
            userId: req.authUser!.id,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          },
          provisioner
        );
        res.json({ success: true, data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/:teacherId/reset-password",
    requirePermission(PERMISSIONS.ACCOUNT_MANAGE),
    validateBody(adminPasswordRecoverySchema),
    async (req, res, next) => {
      try {
        const teacherId = String(req.params.teacherId ?? "").toUpperCase();
        const user = await UserModel.findOne({ uniqueLoginId: teacherId, role: "TEACHER" });
        if (!user) {
          throw new AppError(404, "TEACHER_NOT_FOUND", `Teacher ${teacherId} not found.`);
        }

        const { newPassword, requireChangeOnNextLogin } = req.body as {
          newPassword?: string;
          requireChangeOnNextLogin: boolean;
        };

        if (newPassword) {
          await provisioner.setPassword(user.firebaseUid, newPassword);
          user.mustChangePassword = requireChangeOnNextLogin;
          await user.save();

          await recordAuditLog({
            actorUserId: req.authUser!.id,
            actorRole: "ADMIN",
            action: "ADMIN_TEACHER_PASSWORD_SET",
            targetCollection: "users",
            targetDocumentId: String(user._id),
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
            metadata: { teacherId, requireChangeOnNextLogin },
          });

          res.json({
            success: true,
            data: {
              teacherId,
              email: user.email,
              mode: "DIRECT_PASSWORD_SET",
              mustChangePassword: user.mustChangePassword,
            },
          });
          return;
        }

        const resetLink = await provisioner.generatePasswordResetLink(user.email);
        await recordAuditLog({
          actorUserId: req.authUser!.id,
          actorRole: "ADMIN",
          action: "ADMIN_TEACHER_PASSWORD_RESET_INITIATED",
          targetCollection: "users",
          targetDocumentId: String(user._id),
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
          metadata: { teacherId },
        });
        res.json({
          success: true,
          data: { teacherId, email: user.email, mode: "RESET_LINK", resetLink },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
