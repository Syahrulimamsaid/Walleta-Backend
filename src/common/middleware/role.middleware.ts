import { NextFunction, Response } from "express";
import { UserRole } from "../../../generated/prisma/enums";
import { ForbiddenException, UnauthorizedException } from "../exceptions/app.exception";
import { AuthenticatedRequest } from "../interfaces/auth-user.interface";

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedException("Authentication required");
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new ForbiddenException(
        `Access denied. Required role: ${allowedRoles.join(" or ")}`,
      );
    }

    next();
  };
}
