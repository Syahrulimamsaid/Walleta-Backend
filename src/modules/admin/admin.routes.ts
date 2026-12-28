import { Router } from "express";
import { UserRole } from "../../../generated/prisma/enums";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { requireRole } from "../../common/middleware/role.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { AdminController } from "./admin.controller";
import {
  adminListUsersQuerySchema,
  adminMasterCatIdParamSchema,
  adminUpdateUserSchema,
  adminUserIdParamSchema,
  createMasterCategorySchema,
} from "./admin.validation";

export function createAdminRouter(controller: AdminController): Router {
  const router = Router();

  router.use(authMiddleware, requireRole(UserRole.ADMIN));

  router.get("/overview", asyncHandler(controller.getOverview));

  router.get(
    "/users",
    validateRequest({ query: adminListUsersQuerySchema }),
    asyncHandler(controller.listUsers),
  );
  router.patch(
    "/users/:id",
    validateRequest({ params: adminUserIdParamSchema, body: adminUpdateUserSchema }),
    asyncHandler(controller.updateUser),
  );

  router.get("/master-categories", asyncHandler(controller.listMasterCategories));
  router.post(
    "/master-categories",
    validateRequest({ body: createMasterCategorySchema }),
    asyncHandler(controller.createMasterCategory),
  );
  router.delete(
    "/master-categories/:id",
    validateRequest({ params: adminMasterCatIdParamSchema }),
    asyncHandler(controller.deleteMasterCategory),
  );

  return router;
}
