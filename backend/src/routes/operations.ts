import { Router } from "express";
import {
  createComplaintSchema,
  PERMISSIONS,
  resolveComplaintSchema,
  upsertSubjectSchema,
} from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import { SubjectModel } from "../models";
import {
  getAdminAnalytics,
  listAllComplaintsForAdmin,
  listMyComplaints,
  resolveComplaintByAdmin,
  submitComplaint,
  upsertSubjectByAdmin,
} from "../services/operationsService";

export function createOperationsRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth);

  // Complaints
  router.post(
    "/complaints",
    requireRoles("STUDENT", "PARENT", "TEACHER"),
    validateBody(createComplaintSchema),
    async (req, res, next) => {
      try {
        const created = await submitComplaint(
          {
            userId: req.authUser!.id,
            role: req.authUser!.role as "STUDENT" | "PARENT" | "TEACHER",
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          },
          req.body
        );
        res.status(201).json({ success: true, data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get("/complaints/mine", async (req, res, next) => {
    try {
      const items = await listMyComplaints(req.authUser!.id);
      res.json({ success: true, data: { items } });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/admin/complaints",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.COMPLAINT_MANAGE),
    async (req, res, next) => {
      try {
        const items = await listAllComplaintsForAdmin(
          typeof req.query.status === "string" ? req.query.status : undefined
        );
        res.json({ success: true, data: { items } });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/admin/complaints/:id",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.COMPLAINT_MANAGE),
    validateBody(resolveComplaintSchema),
    async (req, res, next) => {
      try {
        const updated = await resolveComplaintByAdmin(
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

  // Subject management
  router.get(
    "/admin/subjects",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.ACADEMICS_MANAGE),
    async (_req, res, next) => {
      try {
        const items = await SubjectModel.find({}).sort({ name: 1 }).lean();
        res.json({ success: true, data: { items } });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/admin/subjects",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.ACADEMICS_MANAGE),
    validateBody(upsertSubjectSchema),
    async (req, res, next) => {
      try {
        const subject = await upsertSubjectByAdmin(req.authUser!.id, req.body, {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.status(201).json({ success: true, data: subject });
      } catch (err) {
        next(err);
      }
    }
  );

  // Admin Analytics
  router.get(
    "/admin/analytics",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.ANALYTICS_VIEW),
    async (req, res, next) => {
      try {
        const analytics = await getAdminAnalytics(req.authUser!.id);
        res.json({ success: true, data: analytics });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
