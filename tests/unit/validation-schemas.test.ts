import { describe, expect, it } from "bun:test";
import { AccountType, CategoryType, TransactionType } from "../../generated/prisma/enums";
import { createAccountSchema } from "../../src/modules/accounts/accounts.validation";
import { createCategorySchema } from "../../src/modules/categories/categories.validation";
import { createTransactionSchema } from "../../src/modules/transactions/transactions.validation";
import { createTransferSchema } from "../../src/modules/transfers/transfers.validation";

const UUID_1 = "11111111-1111-4111-8111-111111111111";
const UUID_2 = "22222222-2222-4222-8222-222222222222";
const UUID_3 = "33333333-3333-4333-8333-333333333333";

describe("Zod Validation Rules", () => {
  it("requires creditLimit for CREDIT_CARD accounts", () => {
    const res = createAccountSchema.safeParse({
      name: "My Card",
      accountType: AccountType.CREDIT_CARD,
    });
    expect(res.success).toBe(false);

    const valid = createAccountSchema.safeParse({
      name: "My Card",
      accountType: AccountType.CREDIT_CARD,
      creditLimit: 10000000,
    });
    expect(valid.success).toBe(true);
  });

  it("rejects reserved account/payment names as categories", () => {
    for (const forbidden of ["CASH", "DEBIT", "CREDIT", "DEBT"]) {
      const res = createCategorySchema.safeParse({
        name: forbidden,
        type: CategoryType.EXPENSE,
      });
      expect(res.success).toBe(false);
    }

    const ok = createCategorySchema.safeParse({
      name: "Groceries",
      type: CategoryType.EXPENSE,
    });
    expect(ok.success).toBe(true);
  });

  it("enforces transaction amount > 0 and transfer/category rules", () => {
    const zeroAmt = createTransactionSchema.safeParse({
      accountId: UUID_1,
      transactionType: TransactionType.EXPENSE,
      categoryId: UUID_2,
      amount: 0,
    });
    expect(zeroAmt.success).toBe(false);

    const transferWithCat = createTransactionSchema.safeParse({
      accountId: UUID_1,
      destinationAccountId: UUID_2,
      transactionType: TransactionType.TRANSFER,
      categoryId: UUID_3,
      amount: 50000,
    });
    expect(transferWithCat.success).toBe(false);

    const sameAccountTransfer = createTransferSchema.safeParse({
      sourceAccountId: UUID_1,
      destinationAccountId: UUID_1,
      amount: 50000,
    });
    expect(sameAccountTransfer.success).toBe(false);
  });
});
