import { NextFunction, Request, Response } from "express";
import { hasPermission, Permission, UserRole } from "@vidya-sarthi/shared";
import { AppError } from "./errorHandler";

export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required."));
      return;
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      next(
        new AppError(
          403,
          "FORBIDDEN_ROLE",
          "You do not have the required role to perform this action."
        )
      );
      return;
    }

    next();
  };
}

export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required."));
      return;
    }

    if (!hasPermission(req.authUser.role, permission)) {
      next(
        new AppError(
          403,
          "FORBIDDEN_PERMISSION",
          `Missing required permission: ${permission}`
        )
      );
      return;
    }

    next();
  };
}
