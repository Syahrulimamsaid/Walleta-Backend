import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { TransfersController } from "./transfers.controller";
import {
  createTransferSchema,
  transferFilterQuerySchema,
  transferIdParamSchema,
} from "./transfers.validation";

export function createTransfersRouter(controller: TransfersController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/",
    validateRequest({ query: transferFilterQuerySchema }),
    asyncHandler(controller.findAll),
  );
  router.post(
    "/",
    validateRequest({ body: createTransferSchema }),
    asyncHandler(controller.create),
  );
  router.get(
    "/:id",
    validateRequest({ params: transferIdParamSchema }),
    asyncHandler(controller.findById),
  );
  router.delete(
    "/:id",
    validateRequest({ params: transferIdParamSchema }),
    asyncHandler(controller.remove),
  );

  return router;
}
