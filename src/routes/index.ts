import { Router } from "express";
import { AppContainer } from "../container";
import { createAccountsRouter } from "../modules/accounts/accounts.routes";
import { createAdminRouter } from "../modules/admin/admin.routes";
import { createAuthRouter } from "../modules/auth/auth.routes";
import { createCandidatesRouter } from "../modules/candidates/candidates.routes";
import { createCategoriesRouter } from "../modules/categories/categories.routes";
import { createDashboardRouter } from "../modules/dashboard/dashboard.routes";
import { createDebtsRouter } from "../modules/debts/debts.routes";
import { createReceivablesRouter } from "../modules/debts/receivables.routes";
import { createEmailIntegrationRouter } from "../modules/email-integration/email-integration.routes";
import { createReceiptsRouter } from "../modules/receipts/receipts.routes";
import { createRecurringRouter } from "../modules/recurring/recurring.routes";
import { createRefundsRouter } from "../modules/refunds/refunds.routes";
import { createReportsRouter } from "../modules/reports/reports.routes";
import { createTransactionsRouter } from "../modules/transactions/transactions.routes";
import { createTransfersRouter } from "../modules/transfers/transfers.routes";
import { createUsersRouter } from "../modules/users/users.routes";
import { createVoiceRouter } from "../modules/voice/voice.routes";

export function createApiV1Router(container: AppContainer): Router {
  const router = Router();
  const { controllers } = container;

  router.use("/auth", createAuthRouter(controllers.authController));
  router.use("/users", createUsersRouter(controllers.usersController));
  router.use("/accounts", createAccountsRouter(controllers.accountsController));
  router.use("/categories", createCategoriesRouter(controllers.categoriesController));
  router.use("/transactions", createTransactionsRouter(controllers.transactionsController));
  router.use("/transfers", createTransfersRouter(controllers.transfersController));
  router.use("/debts", createDebtsRouter(controllers.debtsController));
  router.use("/receivables", createReceivablesRouter(controllers.debtsController));
  router.use("/refunds", createRefundsRouter(controllers.refundsController));
  router.use("/recurring", createRecurringRouter(controllers.recurringController));
  router.use("/candidates", createCandidatesRouter(controllers.candidatesController));
  router.use("/dashboard", createDashboardRouter(controllers.dashboardController));
  router.use("/reports", createReportsRouter(controllers.reportsController));
  router.use("/voice", createVoiceRouter(controllers.voiceController));
  router.use("/receipts", createReceiptsRouter(controllers.receiptsController));
  router.use(
    "/email-integration",
    createEmailIntegrationRouter(controllers.emailController),
  );
  router.use("/admin", createAdminRouter(controllers.adminController));

  return router;
}
