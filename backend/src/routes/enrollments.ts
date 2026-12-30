import { Router } from "express";
import { createEnrollmentRequestSchema, PERMISSIONS } from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import {
  cancelMyEnrollmentRequest,
  listMyEnrollmentRequests,
  submitEnrollmentRequest,
} from "../services/enrollmentService";

export function createEnrollmentsRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth, requireRoles("TEACHER", "ADMIN"));

  router.post(
    "/",
    requirePermission(PERMISSIONS.ENROLLMENT_SUBMIT),
    validateBody(createEnrollmentRequestSchema),
    async (req, res, next) => {
      try {
        const created = await submitEnrollmentRequest(req.body, {
          userId: req.authUser!.id,
          role: req.authUser!.role as "ADMIN" | "TEACHER",
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.status(201).json({
          success: true,
          data: created,
          message: "Student enrolment request submitted for admin approval.",
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get("/mine", async (req, res, next) => {
    try {
      const items = await listMyEnrollmentRequests(req.authUser!.id);
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  });

  router.patch("/:id/cancel", async (req, res, next) => {
    try {
      const updated = await cancelMyEnrollmentRequest(
        String(req.params.id ?? ""),
        req.authUser!.id,
        {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        }
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
