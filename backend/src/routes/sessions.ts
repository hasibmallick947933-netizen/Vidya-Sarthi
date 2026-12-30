import { Router } from "express";
import {
  endSessionSchema,
  PERMISSIONS,
  startSessionSchema,
} from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import {
  endTuitionSession,
  listAttendanceRecords,
  listSessionsForTeacher,
  startTuitionSession,
} from "../services/sessionService";

export function createSessionsRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth, requireRoles("TEACHER"));

  router.post(
    "/start",
    requirePermission(PERMISSIONS.SESSION_START_END),
    validateBody(startSessionSchema),
    async (req, res, next) => {
      try {
        const session = await startTuitionSession(req.authUser!.id, req.body, {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.status(201).json({
          success: true,
          data: session,
          message: "Tuition session started.",
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/:sessionId/end",
    requirePermission(PERMISSIONS.SESSION_START_END),
    validateBody(endSessionSchema),
    async (req, res, next) => {
      try {
        const session = await endTuitionSession(
          req.authUser!.id,
          String(req.params.sessionId ?? ""),
          req.body,
          {
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          }
        );
        res.json({
          success: true,
          data: session,
          message: "Tuition session ended and attendance updated.",
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get("/mine", async (req, res, next) => {
    try {
      const data = await listSessionsForTeacher(req.authUser!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.get("/attendance/mine", async (req, res, next) => {
    try {
      const data = await listAttendanceRecords({
        teacherUserId: req.authUser!.id,
        page: typeof req.query.page === "string" ? Number(req.query.page) : 1,
        limit: typeof req.query.limit === "string" ? Number(req.query.limit) : 15,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
