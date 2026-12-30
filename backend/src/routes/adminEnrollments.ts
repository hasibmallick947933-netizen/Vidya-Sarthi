import { Router } from "express";
import {
  adminCreateStudentSchema,
  PERMISSIONS,
  reassignTeacherSchema,
  reviewEnrollmentRequestSchema,
} from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import { StudentProfileModel } from "../models";
import {
  createStudentByAdmin,
  listAssignmentsForAdmin,
  listEnrollmentsForAdmin,
  reassignStudentTeacher,
  reviewEnrollmentByAdmin,
} from "../services/enrollmentService";
import { firebaseIdentityProvisioner, IdentityProvisioner } from "../services/teacherService";

export function createAdminEnrollmentsRouter(
  verifyToken?: FirebaseTokenVerifier,
  provisioner: IdentityProvisioner = firebaseIdentityProvisioner
): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth, requireRoles("ADMIN"));

  router.get(
    "/enrollments",
    requirePermission(PERMISSIONS.ENROLLMENT_APPROVE_OR_REJECT),
    async (req, res, next) => {
      try {
        const result = await listEnrollmentsForAdmin({
          status: typeof req.query.status === "string" ? req.query.status : undefined,
          search: typeof req.query.search === "string" ? req.query.search : undefined,
          page: typeof req.query.page === "string" ? Number(req.query.page) : 1,
          limit: typeof req.query.limit === "string" ? Number(req.query.limit) : 12,
        });
        res.json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/enrollments/:id/review",
    requirePermission(PERMISSIONS.ENROLLMENT_APPROVE_OR_REJECT),
    validateBody(reviewEnrollmentRequestSchema),
    async (req, res, next) => {
      try {
        const result = await reviewEnrollmentByAdmin(
          String(req.params.id ?? ""),
          req.body,
          {
            userId: req.authUser!.id,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          },
          provisioner
        );
        res.json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/students",
    requirePermission(PERMISSIONS.STUDENT_VIEW_ALL),
    async (_req, res, next) => {
      try {
        const items = await StudentProfileModel.find({})
          .select("+fullAddress")
          .sort({ createdAt: -1 })
          .limit(50)
          .lean();
        res.json({ success: true, data: { items } });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/students",
    requirePermission(PERMISSIONS.ENROLLMENT_APPROVE_OR_REJECT),
    validateBody(adminCreateStudentSchema),
    async (req, res, next) => {
      try {
        const created = await createStudentByAdmin(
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
          message: `Student ${created.studentId} enrolled successfully.`,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/assignments",
    requirePermission(PERMISSIONS.ASSIGNMENT_MANAGE),
    async (_req, res, next) => {
      try {
        const items = await listAssignmentsForAdmin();
        res.json({ success: true, data: { items } });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/assignments/:id/reassign",
    requirePermission(PERMISSIONS.ASSIGNMENT_MANAGE),
    validateBody(reassignTeacherSchema),
    async (req, res, next) => {
      try {
        const updated = await reassignStudentTeacher(
          String(req.params.id ?? ""),
          req.body,
          {
            userId: req.authUser!.id,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          }
        );
        res.json({ success: true, data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
