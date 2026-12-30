import { Router } from "express";
import { PERMISSIONS } from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { AcademicClassModel, SubjectModel } from "../models";
import { getAdminDashboardStats } from "../services/teacherService";

export function createRbacRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.get("/academics/catalog", requireAuth, async (_req, res, next) => {
    try {
      const [classes, subjects] = await Promise.all([
        AcademicClassModel.find({ isActive: true }).sort({ level: 1 }).lean(),
        SubjectModel.find({ isActive: true }).sort({ name: 1 }).lean(),
      ]);

      res.json({
        success: true,
        data: { classes, subjects },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/admin/overview",
    requireAuth,
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.ANALYTICS_VIEW),
    async (req, res, next) => {
      try {
        const stats = await getAdminDashboardStats();
        res.json({
          success: true,
          data: {
            scope: "ADMIN_CONTROL_CENTER",
            actorId: req.authUser!.uniqueLoginId,
            stats,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/teacher/workspace",
    requireAuth,
    requireRoles("TEACHER"),
    requirePermission(PERMISSIONS.SESSION_START_END),
    (req, res) => {
      res.json({
        success: true,
        data: {
          scope: "TEACHER_WORKSPACE",
          actorId: req.authUser!.uniqueLoginId,
        },
      });
    }
  );

  router.get(
    "/student/workspace",
    requireAuth,
    requireRoles("STUDENT", "PARENT"),
    requirePermission(PERMISSIONS.STUDENT_VIEW_SELF),
    (req, res) => {
      res.json({
        success: true,
        data: {
          scope: "STUDENT_PARENT_WORKSPACE",
          actorId: req.authUser!.uniqueLoginId,
        },
      });
    }
  );

  return router;
}
