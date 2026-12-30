import { NextFunction, Request, Response } from "express";
import { AuthenticatedUser } from "@vidya-sarthi/shared";
import { defaultFirebaseTokenVerifier, FirebaseTokenVerifier } from "../config/firebase";
import { UserModel } from "../models";
import { AppError } from "./errorHandler";

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export interface AuthMiddlewareOptions {
  verifyToken?: FirebaseTokenVerifier;
  allowPendingPasswordChange?: boolean;
}

export function createRequireAuth(options: AuthMiddlewareOptions = {}) {
  const verifyToken = options.verifyToken ?? defaultFirebaseTokenVerifier;
  const allowPendingPasswordChange = options.allowPendingPasswordChange ?? false;

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new AppError(401, "UNAUTHORIZED", "Missing or malformed Authorization bearer token.");
      }

      const idToken = authHeader.slice("Bearer ".length).trim();
      if (!idToken) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication token is empty.");
      }

      let decoded;
      try {
        decoded = await verifyToken(idToken);
      } catch {
        throw new AppError(401, "INVALID_TOKEN", "Invalid or expired authentication token.");
      }

      const userDoc = await UserModel.findOne({ firebaseUid: decoded.uid });
      if (!userDoc) {
        throw new AppError(
          403,
          "ACCOUNT_NOT_PROVISIONED",
          "Your authentication identity is not linked to an active Vidya Sarthi account."
        );
      }

      if (userDoc.status !== "ACTIVE") {
        throw new AppError(
          403,
          "ACCOUNT_INACTIVE",
          `Account access is currently restricted (status: ${userDoc.status}).`
        );
      }

      if (!allowPendingPasswordChange && userDoc.mustChangePassword) {
        throw new AppError(
          403,
          "PASSWORD_CHANGE_REQUIRED",
          "You must change your initial password before accessing platform features."
        );
      }

      req.authUser = {
        id: String(userDoc._id),
        firebaseUid: userDoc.firebaseUid,
        uniqueLoginId: userDoc.uniqueLoginId,
        email: userDoc.email,
        fullName: userDoc.fullName,
        role: userDoc.role,
        status: userDoc.status,
        mustChangePassword: userDoc.mustChangePassword,
        lastLoginAt: userDoc.lastLoginAt?.toISOString(),
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}
