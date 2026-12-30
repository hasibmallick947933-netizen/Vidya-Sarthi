import { Router } from "express";
import {
  createRecordingSchema,
  grantRecordingConsentSchema,
  PERMISSIONS,
  updateRecordingRetentionSchema,
} from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import {
  createSessionRecording,
  deleteRecordingByAdmin,
  grantOrUpdateConsent,
  listConsentsForActor,
  listRecordingsForActor,
  revokeConsent,
  updateRecordingRetentionByAdmin,
} from "../services/recordingService";

export function createRecordingsRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth);

  // Multi-party consent endpoints
  router.get("/consents", async (req, res, next) => {
    try {
      const items = await listConsentsForActor({
        userId: req.authUser!.id,
        role: req.authUser!.role,
      });
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/consents",
    validateBody(grantRecordingConsentSchema),
    async (req, res, next) => {
      try {
        const updated = await grantOrUpdateConsent(
          {
            userId: req.authUser!.id,
            role: req.authUser!.role,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          },
          req.body
        );
        res.json({ success: true, data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post("/consents/:id/revoke", async (req, res, next) => {
    try {
      const revoked = await revokeConsent(
        {
          userId: req.authUser!.id,
          role: req.authUser!.role,
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        },
        String(req.params.id ?? "")
      );
      res.json({ success: true, data: revoked });
    } catch (err) {
      next(err);
    }
  });

  // Recording creation (Teacher-only, consent-gated)
  router.post(
    "/recordings",
    requireRoles("TEACHER"),
    requirePermission(PERMISSIONS.RECORDING_CREATE_WITH_CONSENT),
    validateBody(createRecordingSchema),
    async (req, res, next) => {
      try {
        const created = await createSessionRecording(req.authUser!.id, req.body, {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.status(201).json({ success: true, data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  // Role-scoped recording list (Admin=all, Teacher=own, Student/Parent=permitted only)
  router.get("/recordings", async (req, res, next) => {
    try {
      const items = await listRecordingsForActor({
        userId: req.authUser!.id,
        role: req.authUser!.role,
      });
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  });

  // Admin retention & deletion management
  router.patch(
    "/admin/recordings/:id/retention",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.RECORDING_MANAGE_ALL),
    validateBody(updateRecordingRetentionSchema),
    async (req, res, next) => {
      try {
        const updated = await updateRecordingRetentionByAdmin(
          req.authUser!.id,
          String(req.params.id ?? ""),
          req.body,
          {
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

  router.delete(
    "/admin/recordings/:id",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.RECORDING_MANAGE_ALL),
    async (req, res, next) => {
      try {
        const deleted = await deleteRecordingByAdmin(
          req.authUser!.id,
          String(req.params.id ?? ""),
          {
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          }
        );
        res.json({ success: true, data: deleted });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
