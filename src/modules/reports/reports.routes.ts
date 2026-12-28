import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { ReportsController } from "./reports.controller";
import {
  dateRangeReportQuerySchema,
  monthlyReportQuerySchema,
  yearlyReportQuerySchema,
} from "./reports.validation";

export function createReportsRouter(controller: ReportsController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/monthly",
    validateRequest({ query: monthlyReportQuerySchema }),
    asyncHandler(controller.monthly),
  );
  router.get(
    "/yearly",
    validateRequest({ query: yearlyReportQuerySchema }),
    asyncHandler(controller.yearly),
  );
  router.get(
    "/cash-flow",
    validateRequest({ query: dateRangeReportQuerySchema }),
    asyncHandler(controller.cashFlow),
  );
  router.get("/accounts", asyncHandler(controller.accounts));
  router.get("/debts", asyncHandler(controller.debts));
  router.get("/receivables", asyncHandler(controller.receivables));
  router.get(
    "/credit-cards",
    validateRequest({ query: dateRangeReportQuerySchema }),
    asyncHandler(controller.creditCards),
  );
  router.get(
    "/transfers",
    validateRequest({ query: dateRangeReportQuerySchema }),
    asyncHandler(controller.transfers),
  );

  return router;
}
