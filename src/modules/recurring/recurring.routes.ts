import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { RecurringController } from "./recurring.controller";
import {
  createRecurringSchema,
  executeRecurringBodySchema,
  recurringFilterQuerySchema,
  recurringIdParamSchema,
  updateRecurringSchema,
} from "./recurring.validation";

export function createRecurringRouter(controller: RecurringController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.post("/process-due", asyncHandler(controller.processDue));

  router.get(
    "/",
    validateRequest({ query: recurringFilterQuerySchema }),
    asyncHandler(controller.findAll),
  );
  router.post(
    "/",
    validateRequest({ body: createRecurringSchema }),
    asyncHandler(controller.create),
  );
  router.get(
    "/:id",
    validateRequest({ params: recurringIdParamSchema }),
    asyncHandler(controller.findById),
  );
  router.patch(
    "/:id",
    validateRequest({ params: recurringIdParamSchema, body: updateRecurringSchema }),
    asyncHandler(controller.update),
  );
  router.post(
    "/:id/pause",
    validateRequest({ params: recurringIdParamSchema }),
    asyncHandler(controller.pause),
  );
  router.post(
    "/:id/resume",
    validateRequest({ params: recurringIdParamSchema }),
    asyncHandler(controller.resume),
  );
  router.post(
    "/:id/execute",
    validateRequest({ params: recurringIdParamSchema, body: executeRecurringBodySchema }),
    asyncHandler(controller.execute),
  );
  router.get(
    "/:id/executions",
    validateRequest({ params: recurringIdParamSchema }),
    asyncHandler(controller.getExecutions),
  );
  router.delete(
    "/:id",
    validateRequest({ params: recurringIdParamSchema }),
    asyncHandler(controller.remove),
  );

  return router;
}
