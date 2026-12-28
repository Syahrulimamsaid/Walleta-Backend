import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { DashboardController } from "./dashboard.controller";
import { dashboardQuerySchema } from "./dashboard.validation";

export function createDashboardRouter(controller: DashboardController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/",
    validateRequest({ query: dashboardQuerySchema }),
    asyncHandler(controller.getDashboard),
  );

  return router;
}
