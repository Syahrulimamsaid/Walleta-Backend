import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { AccountsController } from "./accounts.controller";
import {
  accountFilterQuerySchema,
  accountIdParamSchema,
  accountTransactionsQuerySchema,
  createAccountSchema,
  updateAccountSchema,
} from "./accounts.validation";

export function createAccountsRouter(controller: AccountsController): Router {
  const router = Router();

  router.use(authMiddleware);

  // Aggregate endpoints (defined before /:id)
  router.get("/summary", asyncHandler(controller.getSummary));
  router.get("/assets/total", asyncHandler(controller.getTotalAssets));
  router.get("/liabilities/total", asyncHandler(controller.getTotalLiabilities));
  router.get("/credit-cards/available-limit", asyncHandler(controller.getAvailableCreditLimit));

  // CRUD & per-account endpoints
  router.get(
    "/",
    validateRequest({ query: accountFilterQuerySchema }),
    asyncHandler(controller.findAll),
  );
  router.post(
    "/",
    validateRequest({ body: createAccountSchema }),
    asyncHandler(controller.create),
  );
  router.get(
    "/:id",
    validateRequest({ params: accountIdParamSchema }),
    asyncHandler(controller.findById),
  );
  router.patch(
    "/:id",
    validateRequest({ params: accountIdParamSchema, body: updateAccountSchema }),
    asyncHandler(controller.update),
  );
  router.delete(
    "/:id",
    validateRequest({ params: accountIdParamSchema }),
    asyncHandler(controller.remove),
  );
  router.get(
    "/:id/balance",
    validateRequest({ params: accountIdParamSchema }),
    asyncHandler(controller.getBalance),
  );
  router.get(
    "/:id/transactions",
    validateRequest({ params: accountIdParamSchema, query: accountTransactionsQuerySchema }),
    asyncHandler(controller.getTransactions),
  );
  router.get(
    "/:id/available-limit",
    validateRequest({ params: accountIdParamSchema }),
    asyncHandler(controller.getAvailableCreditLimit),
  );

  return router;
}
