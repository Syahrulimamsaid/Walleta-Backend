import { describe, expect, it } from "bun:test";
import { Prisma } from "../../generated/prisma/client";
import {
  AccountType,
  CandidateSource,
  CandidateStatus,
  CategoryType,
  RecurringFrequency,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "../../generated/prisma/enums";
import {
  BadRequestException,
  ConflictException,
} from "../../src/common/exceptions/app.exception";
import { AccountsService } from "../../src/modules/accounts/accounts.service";
import { CandidatesService } from "../../src/modules/candidates/candidates.service";
import { RecurringService } from "../../src/modules/recurring/recurring.service";
import { TransactionsService } from "../../src/modules/transactions/transactions.service";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const BANK_ID = "22222222-2222-4222-8222-222222222222";
const CC_ID = "33333333-3333-4333-8333-333333333333";
const INCOME_CAT_ID = "44444444-4444-4444-8444-444444444444";

describe("AccountsService Unit Tests", () => {
  it("keeps credit card limits and outstanding isolated from cash/bank assets", async () => {
    const mockRepo: any = {
      findManyByUser: async () => [
        {
          id: BANK_ID,
          userId: USER_ID,
          name: "BCA",
          accountType: AccountType.BANK,
          institutionName: "BCA",
          accountNumber: null,
          initialBalance: new Prisma.Decimal("5000000.00"),
          currentBalance: new Prisma.Decimal("5000000.00"),
          creditLimit: null,
          outstandingBalance: null,
          billingDay: null,
          dueDay: null,
          currency: "IDR",
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: CC_ID,
          userId: USER_ID,
          name: "Visa",
          accountType: AccountType.CREDIT_CARD,
          institutionName: "BCA",
          accountNumber: null,
          initialBalance: new Prisma.Decimal("0.00"),
          currentBalance: new Prisma.Decimal("0.00"),
          creditLimit: new Prisma.Decimal("10000000.00"),
          outstandingBalance: new Prisma.Decimal("2500000.00"),
          billingDay: 15,
          dueDay: 25,
          currency: "IDR",
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    };

    const service = new AccountsService(mockRepo);
    const summary = await service.getSummary(USER_ID);

    expect(summary.totalAssets).toBe("5000000.00");
    expect(summary.totalLiabilities).toBe("2500000.00");
    expect(summary.netWorth).toBe("2500000.00");
    expect(summary.cashAndBankTotal).toBe("5000000.00");
    expect(summary.creditCardOutstandingTotal).toBe("2500000.00");
    expect(summary.creditCardAvailableLimitTotal).toBe("7500000.00");
  });
});

describe("TransactionsService Unit Tests", () => {
  const mockPrisma: any = {
    $transaction: async (cb: any) => cb(mockPrisma),
  };

  it("prevents confirming an already confirmed transaction", async () => {
    const mockTxRepo: any = {
      findByIdAndUser: async () => ({
        id: "tx-1",
        userId: USER_ID,
        status: TransactionStatus.CONFIRMED,
      }),
    };
    const service = new TransactionsService(
      mockTxRepo,
      {} as any,
      {} as any,
      { record: async () => undefined } as any,
      mockPrisma,
    );

    await expect(service.confirm(USER_ID, "tx-1")).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects EXPENSE transaction using an INCOME category", async () => {
    const mockAccountRepo: any = {
      findByIdAndUser: async () => ({
        id: BANK_ID,
        userId: USER_ID,
        isActive: true,
      }),
    };
    const mockCatRepo: any = {
      findByIdAndUser: async () => ({
        id: INCOME_CAT_ID,
        userId: USER_ID,
        type: CategoryType.INCOME,
        isActive: true,
      }),
    };
    const service = new TransactionsService(
      {} as any,
      mockAccountRepo,
      mockCatRepo,
      { record: async () => undefined } as any,
      mockPrisma,
    );

    await expect(
      service.create(USER_ID, {
        accountId: BANK_ID,
        transactionType: TransactionType.EXPENSE,
        categoryId: INCOME_CAT_ID,
        amount: 50000,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe("RecurringService & CandidatesService Idempotency Tests", () => {
  it("prevents duplicate recurring transaction generation for the same execution date", async () => {
    const execDate = new Date("2026-12-01T00:00:00.000Z");
    const mockRecurringRepo: any = {
      findByIdAndUser: async () => ({
        id: "rule-1",
        userId: USER_ID,
        isActive: true,
        frequency: RecurringFrequency.MONTHLY,
        nextExecutionDate: execDate,
        endDate: null,
      }),
      findExecution: async () => ({
        id: "exec-1",
        recurringRuleId: "rule-1",
        executionDate: execDate,
      }),
    };

    const service = new RecurringService(
      mockRecurringRepo,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await expect(
      service.generateTransaction(USER_ID, "rule-1", execDate),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("prevents double allocation of a candidate", async () => {
    const mockPrisma: any = {
      $transaction: async (cb: any) => cb(mockPrisma),
    };
    const mockCandidateRepo: any = {
      findByIdAndUser: async () => ({
        id: "cand-1",
        userId: USER_ID,
        source: CandidateSource.VOICE,
        status: CandidateStatus.ALLOCATED,
        amount: new Prisma.Decimal("25000.00"),
      }),
    };

    const service = new CandidatesService(
      mockCandidateRepo,
      {} as any,
      mockPrisma,
    );

    await expect(
      service.allocate(USER_ID, "cand-1", {
        transactionType: TransactionType.EXPENSE,
        accountId: BANK_ID,
        categoryId: INCOME_CAT_ID,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("creates candidate cleanly when externalId is new and flags duplicate when seen", async () => {
    let stored = false;
    const mockCandidateRepo: any = {
      findByExternalId: async () =>
        stored
          ? {
              id: "cand-existing",
              userId: USER_ID,
              source: CandidateSource.EMAIL,
              externalId: "msg-123",
              detectedType: TransactionType.EXPENSE,
              amount: new Prisma.Decimal("45000.00"),
              transactionDate: new Date(),
              description: "Grab",
              sender: "noreply@grab.com",
              subject: "Receipt",
              attachmentPath: null,
              rawData: {},
              status: CandidateStatus.PENDING,
              allocatedTransactionId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            }
          : null,
      create: async (data: any) => {
        stored = true;
        return {
          id: "cand-existing",
          ...data,
          allocatedTransactionId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
    };

    const service = new CandidatesService(mockCandidateRepo, {} as any, {} as any);
    const first = await service.createCandidate(USER_ID, {
      source: CandidateSource.EMAIL,
      externalId: "msg-123",
      amount: 45000,
      rawData: { subject: "Receipt" },
    });
    expect(first.isDuplicate).toBe(false);

    const second = await service.createCandidate(USER_ID, {
      source: CandidateSource.EMAIL,
      externalId: "msg-123",
      amount: 45000,
      rawData: { subject: "Receipt" },
    });
    expect(second.isDuplicate).toBe(true);
  });
});
