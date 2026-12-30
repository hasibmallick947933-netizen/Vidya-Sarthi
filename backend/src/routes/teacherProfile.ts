import { Router } from "express";
import { PERMISSIONS, updateTeacherSelfProfileSchema } from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import { listAssignedStudentsForTeacher } from "../services/enrollmentService";
import { getTeacherSelfProfile, updateTeacherSelfProfile } from "../services/teacherService";

export function createTeacherProfileRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth, requireRoles("TEACHER"));

  router.get("/profile", async (req, res, next) => {
    try {
      const profile = await getTeacherSelfProfile(req.authUser!.id);
      res.json({ success: true, data: profile });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    "/profile",
    requirePermission(PERMISSIONS.TEACHER_EDIT_SELF_PROFILE),
    validateBody(updateTeacherSelfProfileSchema),
    async (req, res, next) => {
      try {
        const updated = await updateTeacherSelfProfile(req.authUser!.id, req.body, {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.json({ success: true, data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/students",
    requirePermission(PERMISSIONS.STUDENT_VIEW_ASSIGNED),
    async (req, res, next) => {
      try {
        const items = await listAssignedStudentsForTeacher(req.authUser!.id);
        res.json({ success: true, data: { items } });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
