import { describe, expect, it } from "bun:test";
import {
  AccountType,
  TransactionStatus,
  TransactionType,
} from "../../generated/prisma/enums";
import {
  aggregateTransactionsForPeriod,
  ReportableTransactionRow,
} from "../../src/modules/reports/report-aggregation.helper";

const bankAcc = {
  id: "acc-bank",
  name: "BCA",
  accountType: AccountType.BANK,
};

const ccAcc = {
  id: "acc-cc",
  name: "BCA Visa",
  accountType: AccountType.CREDIT_CARD,
};

const salaryCat = { id: "cat-sal", name: "Salary", type: "INCOME" };
const foodCat = { id: "cat-food", name: "Food", type: "EXPENSE" };

describe("Financial Report Aggregation Rules", () => {
  it("excludes transfers, debt/receivable principal, pending/cancelled, and offsets refunds accurately", () => {
    const rows: ReportableTransactionRow[] = [
      {
        id: "1",
        transactionType: TransactionType.INCOME,
        status: TransactionStatus.CONFIRMED,
        amount: "10000000.00",
        transactionDate: new Date("2026-12-01"),
        accountId: bankAcc.id,
        account: bankAcc,
        category: salaryCat,
        subcategory: null,
      },
      {
        id: "2",
        transactionType: TransactionType.EXPENSE,
        status: TransactionStatus.CONFIRMED,
        amount: "500000.00",
        transactionDate: new Date("2026-12-02"),
        accountId: ccAcc.id,
        account: ccAcc,
        category: foodCat,
        subcategory: null,
      },
      {
        id: "3",
        transactionType: TransactionType.REFUND,
        status: TransactionStatus.CONFIRMED,
        amount: "100000.00",
        transactionDate: new Date("2026-12-03"),
        accountId: ccAcc.id,
        account: ccAcc,
        category: foodCat,
        subcategory: null,
        parentTransaction: { transactionType: TransactionType.EXPENSE },
      },
      {
        id: "4",
        transactionType: TransactionType.TRANSFER,
        status: TransactionStatus.CONFIRMED,
        amount: "2000000.00",
        transactionDate: new Date("2026-12-04"),
        accountId: bankAcc.id,
        account: bankAcc,
        category: null,
        subcategory: null,
      },
      {
        id: "5",
        transactionType: TransactionType.DEBT_DISBURSEMENT,
        status: TransactionStatus.CONFIRMED,
        amount: "5000000.00",
        transactionDate: new Date("2026-12-05"),
        accountId: bankAcc.id,
        account: bankAcc,
        category: null,
        subcategory: null,
      },
      {
        id: "6",
        transactionType: TransactionType.DEBT_REPAYMENT,
        status: TransactionStatus.CONFIRMED,
        amount: "1000000.00",
        transactionDate: new Date("2026-12-06"),
        accountId: bankAcc.id,
        account: bankAcc,
        category: null,
        subcategory: null,
      },
      {
        id: "7",
        transactionType: TransactionType.RECEIVABLE_DISBURSEMENT,
        status: TransactionStatus.CONFIRMED,
        amount: "300000.00",
        transactionDate: new Date("2026-12-07"),
        accountId: bankAcc.id,
        account: bankAcc,
        category: null,
        subcategory: null,
      },
      {
        id: "8",
        transactionType: TransactionType.RECEIVABLE_COLLECTION,
        status: TransactionStatus.CONFIRMED,
        amount: "150000.00",
        transactionDate: new Date("2026-12-08"),
        accountId: bankAcc.id,
        account: bankAcc,
        category: null,
        subcategory: null,
      },
      {
        id: "9",
        transactionType: TransactionType.EXPENSE,
        status: TransactionStatus.PENDING,
        amount: "999999.00",
        transactionDate: new Date("2026-12-09"),
        accountId: bankAcc.id,
        account: bankAcc,
        category: foodCat,
        subcategory: null,
      },
      {
        id: "10",
        transactionType: TransactionType.INCOME,
        status: TransactionStatus.CANCELLED,
        amount: "888888.00",
        transactionDate: new Date("2026-12-10"),
        accountId: bankAcc.id,
        account: bankAcc,
        category: salaryCat,
        subcategory: null,
      },
    ];

    const agg = aggregateTransactionsForPeriod(rows);

    expect(agg.totalIncome).toBe("10000000.00");
    expect(agg.grossExpense).toBe("500000.00");
    expect(agg.expenseRefunds).toBe("100000.00");
    expect(agg.totalExpense).toBe("400000.00");
    expect(agg.netCashFlow).toBe("9600000.00");
    expect(agg.transferVolume).toBe("2000000.00");
    expect(agg.debtDisbursed).toBe("5000000.00");
    expect(agg.debtRepaid).toBe("1000000.00");
    expect(agg.receivableDisbursed).toBe("300000.00");
    expect(agg.receivableCollected).toBe("150000.00");
    expect(agg.expenseByCategory[0].total).toBe("400000.00");
    expect(agg.expenseByAccountType[0]).toEqual({
      accountType: AccountType.CREDIT_CARD,
      total: "400000.00",
    });
  });
});
