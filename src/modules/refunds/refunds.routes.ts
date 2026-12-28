import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { RefundsController } from "./refunds.controller";
import {
  createRefundSchema,
  refundFilterQuerySchema,
  refundIdParamSchema,
} from "./refunds.validation";

export function createRefundsRouter(controller: RefundsController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/",
    validateRequest({ query: refundFilterQuerySchema }),
    asyncHandler(controller.findAll),
  );
  router.post(
    "/",
    validateRequest({ body: createRefundSchema }),
    asyncHandler(controller.create),
  );
  router.get(
    "/:id",
    validateRequest({ params: refundIdParamSchema }),
    asyncHandler(controller.findById),
  );
  router.delete(
    "/:id",
    validateRequest({ params: refundIdParamSchema }),
    asyncHandler(controller.remove),
  );

  return router;
}
