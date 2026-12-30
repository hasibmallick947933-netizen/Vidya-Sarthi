import { Router } from "express";
import { PERMISSIONS, updateStudentProfileSchema } from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import {
  getStudentPortalData,
  updateStudentProfilePhoto,
} from "../services/enrollmentService";
import { listAttendanceRecords } from "../services/sessionService";

export function createStudentPortalRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth, requireRoles("STUDENT", "PARENT"));

  router.get(
    "/portal",
    requirePermission(PERMISSIONS.STUDENT_VIEW_SELF),
    async (req, res, next) => {
      try {
        const data = await getStudentPortalData(req.authUser!.id);
        res.json({ success: true, data });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/profile",
    requirePermission(PERMISSIONS.STUDENT_VIEW_SELF),
    validateBody(updateStudentProfileSchema),
    async (req, res, next) => {
      try {
        const updated = await updateStudentProfilePhoto(
          req.authUser!.id,
          req.body.profilePhotoUrl,
          {
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          }
        );
        res.json({
          success: true,
          data: updated,
          message: "Student profile photo updated.",
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/attendance",
    requirePermission(PERMISSIONS.ATTENDANCE_VIEW_OWN),
    async (req, res, next) => {
      try {
        const data = await listAttendanceRecords({
          studentUserId: req.authUser!.id,
          page: typeof req.query.page === "string" ? Number(req.query.page) : 1,
          limit: typeof req.query.limit === "string" ? Number(req.query.limit) : 15,
        });
        res.json({ success: true, data });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
