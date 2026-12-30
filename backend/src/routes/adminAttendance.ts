import { Router } from "express";
import { adminAdjustAttendanceSchema, PERMISSIONS } from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import {
  adjustAttendanceByAdmin,
  listAttendanceRecords,
} from "../services/sessionService";

export function createAdminAttendanceRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth, requireRoles("ADMIN"));

  router.get(
    "/attendance",
    requirePermission(PERMISSIONS.ATTENDANCE_VIEW_ALL),
    async (req, res, next) => {
      try {
        const result = await listAttendanceRecords({
          status: typeof req.query.status === "string" ? req.query.status : undefined,
          flaggedOnly: req.query.flaggedOnly === "true",
          dateKey: typeof req.query.dateKey === "string" ? req.query.dateKey : undefined,
          page: typeof req.query.page === "string" ? Number(req.query.page) : 1,
          limit: typeof req.query.limit === "string" ? Number(req.query.limit) : 15,
        });
        res.json({ success: true, data: result });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/attendance/:attendanceId",
    requirePermission(PERMISSIONS.ATTENDANCE_MODIFY),
    validateBody(adminAdjustAttendanceSchema),
    async (req, res, next) => {
      try {
        const updated = await adjustAttendanceByAdmin(
          String(req.params.attendanceId ?? ""),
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
