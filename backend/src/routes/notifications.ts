import { Router } from "express";
import { registerFcmTokenSchema } from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import {
  dispatchNotification,
  listNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
  registerFcmToken,
  unregisterFcmToken,
} from "../services/notificationService";
import { z } from "zod";

const adminSendSchema = z.object({
  recipientUserIds: z.array(z.string().min(5)).min(1),
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(2).max(500),
});

export function createNotificationsRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const data = await listNotificationsForUser(
        req.authUser!.id,
        req.query.unreadOnly === "true"
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  router.patch("/:id/read", async (req, res, next) => {
    try {
      const updated = await markNotificationRead(
        req.authUser!.id,
        String(req.params.id ?? "")
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post("/read-all", async (req, res, next) => {
    try {
      const result = await markAllNotificationsRead(req.authUser!.id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/fcm-token",
    validateBody(registerFcmTokenSchema),
    async (req, res, next) => {
      try {
        await registerFcmToken(req.authUser!.id, req.body.token);
        res.json({ success: true, data: { registered: true } });
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    "/fcm-token",
    validateBody(registerFcmTokenSchema),
    async (req, res, next) => {
      try {
        await unregisterFcmToken(req.authUser!.id, req.body.token);
        res.json({ success: true, data: { removed: true } });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/admin/send",
    requireRoles("ADMIN"),
    validateBody(adminSendSchema),
    async (req, res, next) => {
      try {
        await dispatchNotification({
          recipientUserIds: req.body.recipientUserIds,
          title: req.body.title,
          body: req.body.body,
          category: "SYSTEM",
        });
        res.status(201).json({ success: true, data: { sent: true } });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
