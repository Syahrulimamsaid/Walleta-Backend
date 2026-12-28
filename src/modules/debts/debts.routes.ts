import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { DebtsController } from "./debts.controller";
import {
  createDebtSchema,
  debtFilterQuerySchema,
  idParamSchema,
  recordDebtRepaymentSchema,
  updateDebtSchema,
} from "./debts.validation";

export function createDebtsRouter(controller: DebtsController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get("/summary", asyncHandler(controller.getDebtSummary));
  router.get(
    "/",
    validateRequest({ query: debtFilterQuerySchema }),
    asyncHandler(controller.findAllDebts),
  );
  router.post(
    "/",
    validateRequest({ body: createDebtSchema }),
    asyncHandler(controller.createDebt),
  );
  router.get(
    "/:id",
    validateRequest({ params: idParamSchema }),
    asyncHandler(controller.findDebtById),
  );
  router.patch(
    "/:id",
    validateRequest({ params: idParamSchema, body: updateDebtSchema }),
    asyncHandler(controller.updateDebt),
  );
  router.delete(
    "/:id",
    validateRequest({ params: idParamSchema }),
    asyncHandler(controller.deleteDebt),
  );
  router.post(
    "/:id/repayments",
    validateRequest({ params: idParamSchema, body: recordDebtRepaymentSchema }),
    asyncHandler(controller.recordRepayment),
  );
  router.get(
    "/:id/payments",
    validateRequest({ params: idParamSchema }),
    asyncHandler(controller.getDebtPayments),
  );

  return router;
}
