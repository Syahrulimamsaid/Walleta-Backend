import {
  addDecimal,
  formatMoney,
  maxDecimal,
  subDecimal,
  toDecimal,
  ZERO,
} from "../../common/helpers/decimal.helper";
import {
  getMonthDateRange,
  getPreviousMonth,
  getYearDateRange,
} from "../../common/utils/date.util";
import { AccountsService } from "../accounts/accounts.service";
import { DebtsService } from "../debts/debts.service";
import { aggregateTransactionsForPeriod } from "./report-aggregation.helper";
import {
  DateRangeReportQuery,
  MonthlyReportQuery,
  YearlyReportQuery,
} from "./reports.interface";
import { ReportsRepository } from "./reports.repository";

function computePercentChange(currentStr: string, previousStr: string): number | null {
  const cur = Number(currentStr);
  const prev = Number(previousStr);
  if (prev === 0) {
    return cur === 0 ? 0 : null;
  }
  return Number((((cur - prev) / Math.abs(prev)) * 100).toFixed(2));
}

export class ReportsService {
  constructor(
    private readonly reportsRepository: ReportsRepository,
    private readonly accountsService: AccountsService,
    private readonly debtsService: DebtsService,
  ) {}

  async getMonthlyReport(userId: string, query: MonthlyReportQuery = {}) {
    const now = new Date();
    const year = query.year ?? now.getUTCFullYear();
    const month = query.month ?? now.getUTCMonth() + 1;
    const prev = getPreviousMonth(year, month);

    const currentRange = getMonthDateRange(year, month);
    const prevRange = getMonthDateRange(prev.year, prev.month);

    const [currentTxs, prevTxs] = await Promise.all([
      this.reportsRepository.findConfirmedTransactionsInRange(
        userId,
        currentRange.start,
        currentRange.end,
      ),
      this.reportsRepository.findConfirmedTransactionsInRange(
        userId,
        prevRange.start,
        prevRange.end,
      ),
    ]);

    const currentAgg = aggregateTransactionsForPeriod(currentTxs);
    const prevAgg = aggregateTransactionsForPeriod(prevTxs);

    const daysInMonth = currentRange.end.getUTCDate();
    const dailyCashFlow = Array.from({ length: daysInMonth }, (_, idx) => {
      const day = idx + 1;
      const dayTxs = currentTxs.filter(
        (t) => t.transactionDate.getUTCDate() === day,
      );
      const dayAgg = aggregateTransactionsForPeriod(dayTxs);
      const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return {
        date: dateStr,
        day,
        income: dayAgg.totalIncome,
        expense: dayAgg.totalExpense,
        netCashFlow: dayAgg.netCashFlow,
      };
    });

    return {
      period: { year, month, startDate: currentRange.start, endDate: currentRange.end },
      totalIncome: currentAgg.totalIncome,
      totalExpense: currentAgg.totalExpense,
      netCashFlow: currentAgg.netCashFlow,
      grossIncome: currentAgg.grossIncome,
      grossExpense: currentAgg.grossExpense,
      incomeRefunds: currentAgg.incomeRefunds,
      expenseRefunds: currentAgg.expenseRefunds,
      incomePerCategory: currentAgg.incomeByCategory,
      expensePerCategory: currentAgg.expenseByCategory,
      expensePerAccount: currentAgg.expenseByAccount,
      expensePerAccountType: currentAgg.expenseByAccountType,
      dailyCashFlow,
      comparisonPreviousMonth: {
        previousMonth: prev.month,
        previousYear: prev.year,
        previousIncome: prevAgg.totalIncome,
        previousExpense: prevAgg.totalExpense,
        previousNetCashFlow: prevAgg.netCashFlow,
        incomeDelta: formatMoney(subDecimal(currentAgg.totalIncome, prevAgg.totalIncome)),
        expenseDelta: formatMoney(
          subDecimal(currentAgg.totalExpense, prevAgg.totalExpense),
        ),
        netCashFlowDelta: formatMoney(
          subDecimal(currentAgg.netCashFlow, prevAgg.netCashFlow),
        ),
        incomeChangePercent: computePercentChange(
          currentAgg.totalIncome,
          prevAgg.totalIncome,
        ),
        expenseChangePercent: computePercentChange(
          currentAgg.totalExpense,
          prevAgg.totalExpense,
        ),
      },
    };
  }

  async getYearlyReport(userId: string, query: YearlyReportQuery = {}) {
    const year = query.year ?? new Date().getUTCFullYear();
    const prevYear = year - 1;

    const currentRange = getYearDateRange(year);
    const prevRange = getYearDateRange(prevYear);

    const [currentTxs, prevTxs] = await Promise.all([
      this.reportsRepository.findConfirmedTransactionsInRange(
        userId,
        currentRange.start,
        currentRange.end,
      ),
      this.reportsRepository.findConfirmedTransactionsInRange(
        userId,
        prevRange.start,
        prevRange.end,
      ),
    ]);

    const currentAgg = aggregateTransactionsForPeriod(currentTxs);
    const prevAgg = aggregateTransactionsForPeriod(prevTxs);

    const monthlyIncome: Array<{ month: number; total: string }> = [];
    const monthlyExpense: Array<{ month: number; total: string }> = [];

    for (let m = 1; m <= 12; m += 1) {
      const mTxs = currentTxs.filter((t) => t.transactionDate.getUTCMonth() + 1 === m);
      const mAgg = aggregateTransactionsForPeriod(mTxs);
      monthlyIncome.push({ month: m, total: mAgg.totalIncome });
      monthlyExpense.push({ month: m, total: mAgg.totalExpense });
    }

    return {
      period: { year, startDate: currentRange.start, endDate: currentRange.end },
      totalIncome: currentAgg.totalIncome,
      totalExpense: currentAgg.totalExpense,
      netCashFlow: currentAgg.netCashFlow,
      monthlyIncome,
      monthlyExpense,
      categoryBreakdown: {
        income: currentAgg.incomeByCategory,
        expense: currentAgg.expenseByCategory,
      },
      accountBreakdown: {
        income: currentAgg.incomeByAccount,
        expense: currentAgg.expenseByAccount,
        expenseByAccountType: currentAgg.expenseByAccountType,
      },
      yearlyComparison: {
        previousYear: prevYear,
        previousIncome: prevAgg.totalIncome,
        previousExpense: prevAgg.totalExpense,
        previousNetCashFlow: prevAgg.netCashFlow,
        incomeDelta: formatMoney(subDecimal(currentAgg.totalIncome, prevAgg.totalIncome)),
        expenseDelta: formatMoney(
          subDecimal(currentAgg.totalExpense, prevAgg.totalExpense),
        ),
        incomeChangePercent: computePercentChange(
          currentAgg.totalIncome,
          prevAgg.totalIncome,
        ),
        expenseChangePercent: computePercentChange(
          currentAgg.totalExpense,
          prevAgg.totalExpense,
        ),
      },
    };
  }

  async getCashFlowReport(userId: string, query: DateRangeReportQuery = {}) {
    const { start, end } = this.resolveDateRange(query);
    const txs = await this.reportsRepository.findConfirmedTransactionsInRange(
      userId,
      start,
      end,
    );
    const agg = aggregateTransactionsForPeriod(txs);

    return {
      period: { startDate: start, endDate: end },
      operatingCashFlow: {
        totalIncome: agg.totalIncome,
        totalExpense: agg.totalExpense,
        netOperatingCashFlow: agg.netCashFlow,
      },
      financingCashFlow: {
        debtDisbursed: agg.debtDisbursed,
        debtPrincipalRepaid: agg.debtRepaid,
        receivableDisbursed: agg.receivableDisbursed,
        receivablePrincipalCollected: agg.receivableCollected,
      },
      internalTransfers: {
        totalTransferVolume: agg.transferVolume,
      },
      refunds: {
        expenseRefunds: agg.expenseRefunds,
        incomeRefunds: agg.incomeRefunds,
      },
    };
  }

  async getAccountsBalanceReport(userId: string) {
    const [accounts, summary] = await Promise.all([
      this.accountsService.findAll(userId),
      this.accountsService.getSummary(userId),
    ]);

    return {
      summary,
      accounts,
    };
  }

  async getDebtsReport(userId: string) {
    const [summary, list] = await Promise.all([
      this.debtsService.getDebtSummary(userId),
      this.debtsService.findAllDebts(userId, { page: 1, limit: 100 }),
    ]);
    return {
      summary,
      debts: list.items,
    };
  }

  async getReceivablesReport(userId: string) {
    const [summary, list] = await Promise.all([
      this.debtsService.getReceivableSummary(userId),
      this.debtsService.findAllReceivables(userId, { page: 1, limit: 100 }),
    ]);
    return {
      summary,
      receivables: list.items,
    };
  }

  async getCreditCardsReport(userId: string, query: DateRangeReportQuery = {}) {
    const { start, end } = this.resolveDateRange(query);
    const [cards, txs] = await Promise.all([
      this.reportsRepository.findCreditCardAccounts(userId),
      this.reportsRepository.findConfirmedTransactionsInRange(userId, start, end),
    ]);

    let totalLimit = ZERO;
    let totalOutstanding = ZERO;
    let totalAvailable = ZERO;

    const cardDetails = cards.map((card) => {
      const limit = toDecimal(card.creditLimit ?? ZERO);
      const outstanding = toDecimal(card.outstandingBalance ?? ZERO);
      const available = maxDecimal(subDecimal(limit, outstanding), ZERO);
      totalLimit = addDecimal(totalLimit, limit);
      totalOutstanding = addDecimal(totalOutstanding, outstanding);
      totalAvailable = addDecimal(totalAvailable, available);

      const cardTxs = txs.filter((t) => t.accountId === card.id);
      const agg = aggregateTransactionsForPeriod(cardTxs);

      return {
        id: card.id,
        name: card.name,
        institutionName: card.institutionName,
        creditLimit: formatMoney(limit),
        outstandingBalance: formatMoney(outstanding),
        availableCreditLimit: formatMoney(available),
        utilizationPercent: limit.gt(ZERO)
          ? Number(((Number(outstanding.toFixed(2)) / Number(limit.toFixed(2))) * 100).toFixed(2))
          : 0,
        billingDay: card.billingDay,
        dueDay: card.dueDay,
        periodSpending: agg.totalExpense,
        periodRefunds: agg.expenseRefunds,
      };
    });

    return {
      period: { startDate: start, endDate: end },
      totalCreditLimit: formatMoney(totalLimit),
      totalOutstandingBalance: formatMoney(totalOutstanding),
      totalAvailableCreditLimit: formatMoney(totalAvailable),
      cards: cardDetails,
    };
  }

  async getTransfersReport(userId: string, query: DateRangeReportQuery = {}) {
    const { start, end } = this.resolveDateRange(query);
    const transfers = await this.reportsRepository.findTransfersInRange(
      userId,
      start,
      end,
    );

    let totalAmount = ZERO;
    let totalFees = ZERO;

    const items = transfers.map((t) => {
      totalAmount = addDecimal(totalAmount, t.amount);
      totalFees = addDecimal(totalFees, t.fee);
      return {
        id: t.id,
        transferDate: t.transferDate,
        sourceAccount: t.sourceAccount,
        destinationAccount: t.destinationAccount,
        amount: formatMoney(t.amount),
        fee: formatMoney(t.fee),
        description: t.description,
      };
    });

    return {
      period: { startDate: start, endDate: end },
      totalCount: items.length,
      totalTransferAmount: formatMoney(totalAmount),
      totalTransferFees: formatMoney(totalFees),
      transfers: items,
    };
  }

  private resolveDateRange(query: DateRangeReportQuery): { start: Date; end: Date } {
    const now = new Date();
    const year = query.year ?? now.getUTCFullYear();
    const month = query.month ?? now.getUTCMonth() + 1;

    if (query.startDate || query.endDate) {
      const fallback = getMonthDateRange(year, month);
      return {
        start: query.startDate ?? fallback.start,
        end: query.endDate ?? fallback.end,
      };
    }

    if (query.year && !query.month) {
      return getYearDateRange(year);
    }

    return getMonthDateRange(year, month);
  }
}
