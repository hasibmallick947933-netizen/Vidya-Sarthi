import { Router } from "express";
import {
  submitTuitionRequestSchema,
  teacherDiscoveryQuerySchema,
} from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import {
  discoverTeachers,
  getPublicTeacherProfile,
  listMyTuitionRequests,
  submitParentTuitionRequest,
} from "../services/discoveryService";

export function createDiscoveryRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  // Public Teacher Discovery (strictly hides fullAddress, phone, email, exact coordinates)
  router.get("/teachers", async (req, res, next) => {
    try {
      const parsed = teacherDiscoveryQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      const result = await discoverTeachers(parsed.data);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  router.get("/teachers/:teacherId", async (req, res, next) => {
    try {
      const profile = await getPublicTeacherProfile(String(req.params.teacherId ?? ""));
      res.json({ success: true, data: profile });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/tuition-requests",
    requireAuth,
    requireRoles("STUDENT", "PARENT"),
    validateBody(submitTuitionRequestSchema),
    async (req, res, next) => {
      try {
        const created = await submitParentTuitionRequest(req.authUser!.id, req.body, {
          role: req.authUser!.role as "STUDENT" | "PARENT",
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.status(201).json({
          success: true,
          data: created,
          message: "Tuition request submitted for admin review.",
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/tuition-requests/mine",
    requireAuth,
    requireRoles("STUDENT", "PARENT"),
    async (req, res, next) => {
      try {
        const items = await listMyTuitionRequests(req.authUser!.id);
        res.json({ success: true, data: { items } });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
