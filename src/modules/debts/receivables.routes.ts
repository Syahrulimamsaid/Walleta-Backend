import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { DebtsController } from "./debts.controller";
import {
  createReceivableSchema,
  idParamSchema,
  receivableFilterQuerySchema,
  recordReceivableCollectionSchema,
  updateReceivableSchema,
} from "./debts.validation";

export function createReceivablesRouter(controller: DebtsController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get("/summary", asyncHandler(controller.getReceivableSummary));
  router.get(
    "/",
    validateRequest({ query: receivableFilterQuerySchema }),
    asyncHandler(controller.findAllReceivables),
  );
  router.post(
    "/",
    validateRequest({ body: createReceivableSchema }),
    asyncHandler(controller.createReceivable),
  );
  router.get(
    "/:id",
    validateRequest({ params: idParamSchema }),
    asyncHandler(controller.findReceivableById),
  );
  router.patch(
    "/:id",
    validateRequest({ params: idParamSchema, body: updateReceivableSchema }),
    asyncHandler(controller.updateReceivable),
  );
  router.delete(
    "/:id",
    validateRequest({ params: idParamSchema }),
    asyncHandler(controller.deleteReceivable),
  );
  router.post(
    "/:id/collections",
    validateRequest({ params: idParamSchema, body: recordReceivableCollectionSchema }),
    asyncHandler(controller.recordCollection),
  );
  router.get(
    "/:id/collections",
    validateRequest({ params: idParamSchema }),
    asyncHandler(controller.getReceivableCollections),
  );

  return router;
}
