import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { UsersController } from "./users.controller";
import { changePasswordSchema, updateProfileSchema } from "./users.validation";

export function createUsersRouter(controller: UsersController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get("/me", asyncHandler(controller.getMe));
  router.patch(
    "/me",
    validateRequest({ body: updateProfileSchema }),
    asyncHandler(controller.updateMe),
  );
  router.patch(
    "/change-password",
    validateRequest({ body: changePasswordSchema }),
    asyncHandler(controller.changePassword),
  );

  return router;
}
