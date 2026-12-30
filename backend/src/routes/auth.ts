import { Router } from "express";
import {
  changePasswordAuditSchema,
  forgotPasswordRequestSchema,
  getPermissionsForRole,
  loginIdentifierSchema,
} from "@vidya-sarthi/shared";
import { FirebaseTokenVerifier } from "../config/firebase";
import { createRequireAuth } from "../middleware/auth";
import { authRateLimiter } from "../middleware/rateLimit";
import { validateBody } from "../middleware/validate";
import { recordAuditLog } from "../services/auditService";
import {
  completeFirstLoginPasswordChange,
  markUserLoggedIn,
  resolveLoginIdentifier,
} from "../services/authService";

export function createAuthRouter(verifyToken?: FirebaseTokenVerifier): Router {
  const router = Router();
  const requireAuthAllowPasswordChange = createRequireAuth({
    verifyToken,
    allowPendingPasswordChange: true,
  });

  // Public rate-limited identity lookup: maps TCH0001 / STD0001 / email -> Firebase email
  router.post(
    "/resolve-identifier",
    authRateLimiter,
    validateBody(loginIdentifierSchema),
    async (req, res, next) => {
      try {
        const result = await resolveLoginIdentifier(req.body.identifier);
        res.json({
          success: true,
          data: result,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Public rate-limited forgot-password audit & lookup
  router.post(
    "/forgot-password-request",
    authRateLimiter,
    validateBody(forgotPasswordRequestSchema),
    async (req, res, next) => {
      try {
        const resolved = await resolveLoginIdentifier(req.body.identifier);
        await recordAuditLog({
          action: "AUTH_PASSWORD_RESET_REQUESTED",
          metadata: { uniqueLoginId: resolved.uniqueLoginId, role: resolved.role },
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.json({
          success: true,
          data: {
            email: resolved.email,
            uniqueLoginId: resolved.uniqueLoginId,
          },
          message: "Password reset identity verified.",
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Authenticated session hydration (allowed even when mustChangePassword is true so client knows to route to /change-password)
  router.get("/me", requireAuthAllowPasswordChange, async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      const hydrated = await markUserLoggedIn(authUser.id, {
        ipAddress: req.ip,
        userAgent: req.headers["user-agent"],
      });

      res.json({
        success: true,
        data: {
          user: hydrated,
          permissions: getPermissionsForRole(hydrated.role),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/change-password-complete",
    requireAuthAllowPasswordChange,
    validateBody(changePasswordAuditSchema),
    async (req, res, next) => {
      try {
        const result = await completeFirstLoginPasswordChange(req.authUser!.id, {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        });
        res.json({
          success: true,
          data: result,
          message: "Password update recorded. Full account access is now enabled.",
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post("/logout", requireAuthAllowPasswordChange, async (req, res, next) => {
    try {
      await recordAuditLog({
        actorUserId: req.authUser!.id,
        actorRole: req.authUser!.role,
        action: "AUTH_LOGOUT",
        ipAddress: req.ip,
        userAgent: req.headers["user-agent"],
      });

      res.json({
        success: true,
        data: { loggedOut: true },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
