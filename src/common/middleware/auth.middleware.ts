import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import { UserRole } from "../../../generated/prisma/enums";
import { env } from "../../config/env";
import { UnauthorizedException } from "../exceptions/app.exception";
import { ACCESS_TOKEN_COOKIE } from "../helpers/cookie.helper";
import { AuthenticatedRequest, AuthUserPayload } from "../interfaces/auth-user.interface";

export function authMiddleware(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const cookieToken = req.cookies?.[ACCESS_TOKEN_COOKIE] as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : undefined;

  const token = cookieToken || bearerToken;

  if (!token) {
    throw new UnauthorizedException("Access token is required");
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthUserPayload & {
      tokenType?: string;
    };

    if (decoded.tokenType && decoded.tokenType !== "access") {
      throw new UnauthorizedException("Invalid access token");
    }

    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role ?? UserRole.USER,
      plan: decoded.plan,
    };
    next();
  } catch (err) {
    if (err instanceof UnauthorizedException) {
      throw err;
    }
    throw new UnauthorizedException("Invalid or expired access token");
  }
}
