import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { receiptUploadMiddleware } from "../../common/middleware/upload.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { ReceiptsController } from "./receipts.controller";
import { receiptIdParamSchema, uploadReceiptBodySchema } from "./receipts.validation";

export function createReceiptsRouter(controller: ReceiptsController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get("/", asyncHandler(controller.findAll));
  router.post(
    "/upload",
    receiptUploadMiddleware.single("receipt"),
    validateRequest({ body: uploadReceiptBodySchema }),
    asyncHandler(controller.upload),
  );
  router.get(
    "/:id",
    validateRequest({ params: receiptIdParamSchema }),
    asyncHandler(controller.findById),
  );
  router.delete(
    "/:id",
    validateRequest({ params: receiptIdParamSchema }),
    asyncHandler(controller.remove),
  );

  return router;
}
