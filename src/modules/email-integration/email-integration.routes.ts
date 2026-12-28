import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { EmailIntegrationController } from "./email-integration.controller";
import {
  connectEmailAccountSchema,
  detectEmailTransactionsSchema,
  emailAccountIdParamSchema,
  updateEmailOAuthSchema,
} from "./email-integration.validation";

export function createEmailIntegrationRouter(
  controller: EmailIntegrationController,
): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get("/accounts", asyncHandler(controller.listAccounts));
  router.post(
    "/accounts",
    validateRequest({ body: connectEmailAccountSchema }),
    asyncHandler(controller.connectAccount),
  );
  router.patch(
    "/accounts/:id/oauth",
    validateRequest({ params: emailAccountIdParamSchema, body: updateEmailOAuthSchema }),
    asyncHandler(controller.updateOAuth),
  );
  router.delete(
    "/accounts/:id",
    validateRequest({ params: emailAccountIdParamSchema }),
    asyncHandler(controller.removeAccount),
  );

  router.get("/sync-history", asyncHandler(controller.getSyncHistory));
  router.post(
    "/detect",
    validateRequest({ body: detectEmailTransactionsSchema }),
    asyncHandler(controller.detect),
  );

  return router;
}
