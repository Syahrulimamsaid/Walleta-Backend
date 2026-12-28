import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { TransactionsController } from "./transactions.controller";
import {
  createTransactionSchema,
  transactionFilterQuerySchema,
  transactionIdParamSchema,
  updateTransactionSchema,
} from "./transactions.validation";

export function createTransactionsRouter(controller: TransactionsController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/",
    validateRequest({ query: transactionFilterQuerySchema }),
    asyncHandler(controller.findAll),
  );
  router.post(
    "/",
    validateRequest({ body: createTransactionSchema }),
    asyncHandler(controller.create),
  );
  router.get(
    "/:id",
    validateRequest({ params: transactionIdParamSchema }),
    asyncHandler(controller.findById),
  );
  router.patch(
    "/:id",
    validateRequest({ params: transactionIdParamSchema, body: updateTransactionSchema }),
    asyncHandler(controller.update),
  );
  router.post(
    "/:id/confirm",
    validateRequest({ params: transactionIdParamSchema }),
    asyncHandler(controller.confirm),
  );
  router.post(
    "/:id/cancel",
    validateRequest({ params: transactionIdParamSchema }),
    asyncHandler(controller.cancel),
  );
  router.delete(
    "/:id",
    validateRequest({ params: transactionIdParamSchema }),
    asyncHandler(controller.remove),
  );

  return router;
}
