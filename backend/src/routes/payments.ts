import { Router } from "express";
import {
  createPaymentInvoiceSchema,
  PERMISSIONS,
  updatePaymentStatusSchema,
} from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import { validateBody } from "../middleware/validate";
import {
  createPaymentInvoice,
  getMonthlyCollectionReport,
  getPaymentReceipt,
  listPaymentsForAdmin,
  listPaymentsForStudent,
  updatePaymentStatusByAdmin,
} from "../services/paymentService";

export function createPaymentsRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuth = createRequireAuth({ verifyToken });

  router.use(requireAuth);

  // Student / Parent own payment history
  router.get(
    "/student/payments",
    requireRoles("STUDENT", "PARENT"),
    requirePermission(PERMISSIONS.PAYMENT_VIEW_OWN),
    async (req, res, next) => {
      try {
        const items = await listPaymentsForStudent(req.authUser!.id);
        res.json({ success: true, data: { items } });
      } catch (err) {
        next(err);
      }
    }
  );

  // Verified receipt (Admin or owning Student/Parent)
  router.get("/payments/:id/receipt", async (req, res, next) => {
    try {
      const receipt = await getPaymentReceipt(String(req.params.id ?? ""), {
        userId: req.authUser!.id,
        role: req.authUser!.role,
      });
      res.json({ success: true, data: receipt });
    } catch (err) {
      next(err);
    }
  });

  // Admin fee management
  router.get(
    "/admin/payments",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.PAYMENT_MANAGE),
    async (req, res, next) => {
      try {
        const items = await listPaymentsForAdmin({
          billingMonth:
            typeof req.query.billingMonth === "string" ? req.query.billingMonth : undefined,
          status: typeof req.query.status === "string" ? req.query.status : undefined,
        });
        res.json({ success: true, data: { items } });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/admin/payments/generate",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.PAYMENT_MANAGE),
    validateBody(createPaymentInvoiceSchema),
    async (req, res, next) => {
      try {
        const invoice = await createPaymentInvoice(req.authUser!.id, req.body, {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.status(201).json({ success: true, data: invoice });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/admin/payments/:id/status",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.PAYMENT_MANAGE),
    validateBody(updatePaymentStatusSchema),
    async (req, res, next) => {
      try {
        const updated = await updatePaymentStatusByAdmin(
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

  router.get(
    "/admin/payments/report",
    requireRoles("ADMIN"),
    requirePermission(PERMISSIONS.PAYMENT_MANAGE),
    async (req, res, next) => {
      try {
        const rows = await getMonthlyCollectionReport(
          typeof req.query.billingMonth === "string" ? req.query.billingMonth : undefined
        );
        res.json({ success: true, data: { rows } });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
