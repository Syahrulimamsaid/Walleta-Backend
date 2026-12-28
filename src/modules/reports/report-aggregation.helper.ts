import {
  AccountType,
  TransactionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";
import {
  addDecimal,
  formatMoney,
  subDecimal,
  toDecimal,
  ZERO,
} from "../../common/helpers/decimal.helper";
import { Prisma } from "../../database/prisma";

export interface ReportableTransactionRow {
  id: string;
  transactionType: TransactionType;
  status: TransactionStatus;
  amount: Prisma.Decimal | string | number;
  transactionDate: Date;
  accountId: string;
  account: { id: string; name: string; accountType: AccountType };
  category: { id: string; name: string; type: string } | null;
  subcategory: { id: string; name: string; type: string } | null;
  parentTransaction?: { transactionType: TransactionType } | null;
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  categoryName: string;
  total: string;
  percentage: number;
}

export interface AccountBreakdownItem {
  accountId: string;
  accountName: string;
  accountType: AccountType;
  total: string;
}

export interface AccountTypeBreakdownItem {
  accountType: AccountType;
  total: string;
}

export interface PeriodSummaryResult {
  grossIncome: string;
  grossExpense: string;
  incomeRefunds: string;
  expenseRefunds: string;
  totalIncome: string;
  totalExpense: string;
  netCashFlow: string;
  transferVolume: string;
  debtDisbursed: string;
  debtRepaid: string;
  receivableDisbursed: string;
  receivableCollected: string;
  incomeByCategory: CategoryBreakdownItem[];
  expenseByCategory: CategoryBreakdownItem[];
  incomeByAccount: AccountBreakdownItem[];
  expenseByAccount: AccountBreakdownItem[];
  expenseByAccountType: AccountTypeBreakdownItem[];
  topExpenseCategories: CategoryBreakdownItem[];
}

export function aggregateTransactionsForPeriod(
  transactions: ReportableTransactionRow[],
): PeriodSummaryResult {
  let grossIncome = ZERO;
  let grossExpense = ZERO;
  let incomeRefunds = ZERO;
  let expenseRefunds = ZERO;
  let transferVolume = ZERO;
  let debtDisbursed = ZERO;
  let debtRepaid = ZERO;
  let receivableDisbursed = ZERO;
  let receivableCollected = ZERO;

  const incomeCatMap = new Map<string, { categoryId: string | null; name: string; total: Prisma.Decimal }>();
  const expenseCatMap = new Map<string, { categoryId: string | null; name: string; total: Prisma.Decimal }>();
  const incomeAccMap = new Map<string, { accountId: string; name: string; accountType: AccountType; total: Prisma.Decimal }>();
  const expenseAccMap = new Map<string, { accountId: string; name: string; accountType: AccountType; total: Prisma.Decimal }>();
  const expenseAccTypeMap = new Map<AccountType, Prisma.Decimal>();

  const addToCatMap = (
    map: Map<string, { categoryId: string | null; name: string; total: Prisma.Decimal }>,
    cat: { id: string; name: string } | null,
    delta: Prisma.Decimal,
  ) => {
    const key = cat?.id ?? "UNCATEGORIZED";
    const entry = map.get(key) ?? {
      categoryId: cat?.id ?? null,
      name: cat?.name ?? "Uncategorized",
      total: ZERO,
    };
    entry.total = addDecimal(entry.total, delta);
    map.set(key, entry);
  };

  const addToAccMap = (
    map: Map<string, { accountId: string; name: string; accountType: AccountType; total: Prisma.Decimal }>,
    acc: { id: string; name: string; accountType: AccountType },
    delta: Prisma.Decimal,
  ) => {
    const entry = map.get(acc.id) ?? {
      accountId: acc.id,
      name: acc.name,
      accountType: acc.accountType,
      total: ZERO,
    };
    entry.total = addDecimal(entry.total, delta);
    map.set(acc.id, entry);
  };

  for (const tx of transactions) {
    if (tx.status !== TransactionStatus.CONFIRMED) continue;
    const amt = toDecimal(tx.amount);

    switch (tx.transactionType) {
      case TransactionType.INCOME: {
        grossIncome = addDecimal(grossIncome, amt);
        addToCatMap(incomeCatMap, tx.category, amt);
        addToAccMap(incomeAccMap, tx.account, amt);
        break;
      }
      case TransactionType.EXPENSE: {
        grossExpense = addDecimal(grossExpense, amt);
        addToCatMap(expenseCatMap, tx.category, amt);
        addToAccMap(expenseAccMap, tx.account, amt);
        expenseAccTypeMap.set(
          tx.account.accountType,
          addDecimal(expenseAccTypeMap.get(tx.account.accountType) ?? ZERO, amt),
        );
        break;
      }
      case TransactionType.REFUND: {
        const parentType = tx.parentTransaction?.transactionType;
        if (parentType === TransactionType.INCOME) {
          incomeRefunds = addDecimal(incomeRefunds, amt);
          addToCatMap(incomeCatMap, tx.category, amt.negated());
          addToAccMap(incomeAccMap, tx.account, amt.negated());
        } else {
          // Refund of an expense offsets expense (never counted as income)
          expenseRefunds = addDecimal(expenseRefunds, amt);
          addToCatMap(expenseCatMap, tx.category, amt.negated());
          addToAccMap(expenseAccMap, tx.account, amt.negated());
          expenseAccTypeMap.set(
            tx.account.accountType,
            subDecimal(expenseAccTypeMap.get(tx.account.accountType) ?? ZERO, amt),
          );
        }
        break;
      }
      case TransactionType.TRANSFER:
        transferVolume = addDecimal(transferVolume, amt);
        break;
      case TransactionType.DEBT_DISBURSEMENT:
        debtDisbursed = addDecimal(debtDisbursed, amt);
        break;
      case TransactionType.DEBT_REPAYMENT:
        debtRepaid = addDecimal(debtRepaid, amt);
        break;
      case TransactionType.RECEIVABLE_DISBURSEMENT:
        receivableDisbursed = addDecimal(receivableDisbursed, amt);
        break;
      case TransactionType.RECEIVABLE_COLLECTION:
        receivableCollected = addDecimal(receivableCollected, amt);
        break;
      case TransactionType.ADJUSTMENT:
        // Adjustments are excluded from operational income/expense metrics
        break;
    }
  }

  const totalIncome = subDecimal(grossIncome, incomeRefunds);
  const totalExpense = subDecimal(grossExpense, expenseRefunds);
  const netCashFlow = subDecimal(totalIncome, totalExpense);

  const buildCategoryBreakdown = (
    map: Map<string, { categoryId: string | null; name: string; total: Prisma.Decimal }>,
    denominator: Prisma.Decimal,
  ): CategoryBreakdownItem[] => {
    const denomNum = Number(denominator.toFixed(2));
    return Array.from(map.values())
      .filter((item) => !item.total.eq(ZERO))
      .sort((a, b) => b.total.comparedTo(a.total))
      .map((item) => ({
        categoryId: item.categoryId,
        categoryName: item.name,
        total: formatMoney(item.total),
        percentage:
          denomNum > 0
            ? Number(((Number(item.total.toFixed(2)) / denomNum) * 100).toFixed(2))
            : 0,
      }));
  };

  const incomeByCategory = buildCategoryBreakdown(incomeCatMap, totalIncome);
  const expenseByCategory = buildCategoryBreakdown(expenseCatMap, totalExpense);

  const incomeByAccount = Array.from(incomeAccMap.values())
    .sort((a, b) => b.total.comparedTo(a.total))
    .map((item) => ({
      accountId: item.accountId,
      accountName: item.name,
      accountType: item.accountType,
      total: formatMoney(item.total),
    }));

  const expenseByAccount = Array.from(expenseAccMap.values())
    .sort((a, b) => b.total.comparedTo(a.total))
    .map((item) => ({
      accountId: item.accountId,
      accountName: item.name,
      accountType: item.accountType,
      total: formatMoney(item.total),
    }));

  const expenseByAccountType = Array.from(expenseAccTypeMap.entries())
    .sort((a, b) => b[1].comparedTo(a[1]))
    .map(([accountType, total]) => ({
      accountType,
      total: formatMoney(total),
    }));

  return {
    grossIncome: formatMoney(grossIncome),
    grossExpense: formatMoney(grossExpense),
    incomeRefunds: formatMoney(incomeRefunds),
    expenseRefunds: formatMoney(expenseRefunds),
    totalIncome: formatMoney(totalIncome),
    totalExpense: formatMoney(totalExpense),
    netCashFlow: formatMoney(netCashFlow),
    transferVolume: formatMoney(transferVolume),
    debtDisbursed: formatMoney(debtDisbursed),
    debtRepaid: formatMoney(debtRepaid),
    receivableDisbursed: formatMoney(receivableDisbursed),
    receivableCollected: formatMoney(receivableCollected),
    incomeByCategory,
    expenseByCategory,
    incomeByAccount,
    expenseByAccount,
    expenseByAccountType,
    topExpenseCategories: expenseByCategory.slice(0, 5),
  };
}
