import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { authRateLimiter } from "../../common/middleware/rate-limit.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { changePasswordSchema, updateProfileSchema } from "../users/users.validation";
import { AuthController } from "./auth.controller";
import {
  loginSchema,
  logoutSchema,
  refreshTokenSchema,
  registerSchema,
} from "./auth.validation";

export function createAuthRouter(controller: AuthController): Router {
  const router = Router();

  router.post(
    "/register",
    authRateLimiter,
    validateRequest({ body: registerSchema }),
    asyncHandler(controller.register),
  );

  router.post(
    "/login",
    authRateLimiter,
    validateRequest({ body: loginSchema }),
    asyncHandler(controller.login),
  );

  router.post(
    "/refresh",
    authRateLimiter,
    validateRequest({ body: refreshTokenSchema }),
    asyncHandler(controller.refresh),
  );

  router.post(
    "/logout",
    authMiddleware,
    validateRequest({ body: logoutSchema }),
    asyncHandler(controller.logout),
  );

  router.get("/me", authMiddleware, asyncHandler(controller.me));

  router.patch(
    "/profile",
    authMiddleware,
    validateRequest({ body: updateProfileSchema }),
    asyncHandler(controller.updateProfile),
  );

  router.patch(
    "/change-password",
    authMiddleware,
    validateRequest({ body: changePasswordSchema }),
    asyncHandler(controller.changePassword),
  );

  return router;
}
