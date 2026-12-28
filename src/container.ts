import { PrismaClient } from "../generated/prisma/client";
import { AuditService } from "./common/services/audit.service";
import { env } from "./config/env";
import { AccountsController } from "./modules/accounts/accounts.controller";
import { AccountsRepository } from "./modules/accounts/accounts.repository";
import { AccountsService } from "./modules/accounts/accounts.service";
import { AdminController } from "./modules/admin/admin.controller";
import { AdminRepository } from "./modules/admin/admin.repository";
import { AdminService } from "./modules/admin/admin.service";
import { AuthController } from "./modules/auth/auth.controller";
import { AuthRepository } from "./modules/auth/auth.repository";
import { AuthService } from "./modules/auth/auth.service";
import { CandidatesController } from "./modules/candidates/candidates.controller";
import { CandidatesRepository } from "./modules/candidates/candidates.repository";
import { CandidatesService } from "./modules/candidates/candidates.service";
import { CategoriesController } from "./modules/categories/categories.controller";
import { CategoriesRepository } from "./modules/categories/categories.repository";
import { CategoriesService } from "./modules/categories/categories.service";
import { DashboardController } from "./modules/dashboard/dashboard.controller";
import { DashboardRepository } from "./modules/dashboard/dashboard.repository";
import { DashboardService } from "./modules/dashboard/dashboard.service";
import { DebtsController } from "./modules/debts/debts.controller";
import { DebtsRepository } from "./modules/debts/debts.repository";
import { DebtsService } from "./modules/debts/debts.service";
import { EmailIntegrationController } from "./modules/email-integration/email-integration.controller";
import { EmailIntegrationRepository } from "./modules/email-integration/email-integration.repository";
import { EmailIntegrationService } from "./modules/email-integration/email-integration.service";
import { ReceiptsController } from "./modules/receipts/receipts.controller";
import { ReceiptsRepository } from "./modules/receipts/receipts.repository";
import { ReceiptsService } from "./modules/receipts/receipts.service";
import { RecurringController } from "./modules/recurring/recurring.controller";
import { RecurringRepository } from "./modules/recurring/recurring.repository";
import { RecurringScheduler } from "./modules/recurring/recurring.scheduler";
import { RecurringService } from "./modules/recurring/recurring.service";
import { RefundsController } from "./modules/refunds/refunds.controller";
import { RefundsRepository } from "./modules/refunds/refunds.repository";
import { RefundsService } from "./modules/refunds/refunds.service";
import { ReportsController } from "./modules/reports/reports.controller";
import { ReportsRepository } from "./modules/reports/reports.repository";
import { ReportsService } from "./modules/reports/reports.service";
import { TransactionsController } from "./modules/transactions/transactions.controller";
import { TransactionsRepository } from "./modules/transactions/transactions.repository";
import { TransactionsService } from "./modules/transactions/transactions.service";
import { TransfersController } from "./modules/transfers/transfers.controller";
import { TransfersRepository } from "./modules/transfers/transfers.repository";
import { TransfersService } from "./modules/transfers/transfers.service";
import { UsersController } from "./modules/users/users.controller";
import { UsersRepository } from "./modules/users/users.repository";
import { UsersService } from "./modules/users/users.service";
import { VoiceController } from "./modules/voice/voice.controller";
import { VoiceRepository } from "./modules/voice/voice.repository";
import { VoiceService } from "./modules/voice/voice.service";

export function createContainer(prisma: PrismaClient) {
  const auditService = new AuditService();

  // Repositories
  const usersRepository = new UsersRepository(prisma);
  const authRepository = new AuthRepository(prisma);
  const accountsRepository = new AccountsRepository(prisma);
  const categoriesRepository = new CategoriesRepository(prisma);
  const transactionsRepository = new TransactionsRepository(prisma);
  const transfersRepository = new TransfersRepository(prisma);
  const refundsRepository = new RefundsRepository(prisma);
  const debtsRepository = new DebtsRepository(prisma);
  const recurringRepository = new RecurringRepository(prisma);
  const candidatesRepository = new CandidatesRepository(prisma);
  const voiceRepository = new VoiceRepository(prisma);
  const receiptsRepository = new ReceiptsRepository(prisma);
  const emailRepository = new EmailIntegrationRepository(prisma);
  const dashboardRepository = new DashboardRepository(prisma);
  const reportsRepository = new ReportsRepository(prisma);
  const adminRepository = new AdminRepository(prisma);

  // Services
  const usersService = new UsersService(usersRepository, prisma);
  const authService = new AuthService(authRepository, usersRepository, prisma);
  const accountsService = new AccountsService(accountsRepository);
  const categoriesService = new CategoriesService(categoriesRepository);
  const transactionsService = new TransactionsService(
    transactionsRepository,
    accountsRepository,
    categoriesRepository,
    auditService,
    prisma,
  );
  const transfersService = new TransfersService(
    transfersRepository,
    transactionsService,
    prisma,
  );
  const refundsService = new RefundsService(
    refundsRepository,
    transactionsRepository,
    transactionsService,
    prisma,
  );
  const debtsService = new DebtsService(
    debtsRepository,
    transactionsService,
    prisma,
  );
  const recurringService = new RecurringService(
    recurringRepository,
    accountsRepository,
    categoriesRepository,
    transactionsService,
    prisma,
  );
  const candidatesService = new CandidatesService(
    candidatesRepository,
    transactionsService,
    prisma,
  );
  const voiceService = new VoiceService(
    voiceRepository,
    candidatesService,
    prisma,
  );
  const receiptsService = new ReceiptsService(
    receiptsRepository,
    candidatesService,
    prisma,
  );
  const emailService = new EmailIntegrationService(
    emailRepository,
    candidatesService,
    prisma,
  );
  const dashboardService = new DashboardService(
    dashboardRepository,
    accountsService,
  );
  const reportsService = new ReportsService(
    reportsRepository,
    accountsService,
    debtsService,
  );
  const adminService = new AdminService(adminRepository);

  // Controllers
  const authController = new AuthController(authService, usersService);
  const usersController = new UsersController(usersService);
  const accountsController = new AccountsController(accountsService);
  const categoriesController = new CategoriesController(categoriesService);
  const transactionsController = new TransactionsController(transactionsService);
  const transfersController = new TransfersController(transfersService);
  const refundsController = new RefundsController(refundsService);
  const debtsController = new DebtsController(debtsService);
  const recurringController = new RecurringController(recurringService);
  const candidatesController = new CandidatesController(candidatesService);
  const voiceController = new VoiceController(voiceService);
  const receiptsController = new ReceiptsController(receiptsService);
  const emailController = new EmailIntegrationController(emailService);
  const dashboardController = new DashboardController(dashboardService);
  const reportsController = new ReportsController(reportsService);
  const adminController = new AdminController(adminService);

  // Scheduler
  const recurringScheduler = new RecurringScheduler(
    recurringService,
    env.RECURRING_SCHEDULER_INTERVAL_MS,
  );

  return {
    services: {
      usersService,
      authService,
      accountsService,
      categoriesService,
      transactionsService,
      transfersService,
      refundsService,
      debtsService,
      recurringService,
      candidatesService,
      voiceService,
      receiptsService,
      emailService,
      dashboardService,
      reportsService,
      adminService,
    },
    controllers: {
      authController,
      usersController,
      accountsController,
      categoriesController,
      transactionsController,
      transfersController,
      refundsController,
      debtsController,
      recurringController,
      candidatesController,
      voiceController,
      receiptsController,
      emailController,
      dashboardController,
      reportsController,
      adminController,
    },
    recurringScheduler,
  };
}

export type AppContainer = ReturnType<typeof createContainer>;
