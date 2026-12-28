import { AccountType } from "../../../generated/prisma/enums";
import {
  addDecimal,
  formatMoney,
  subDecimal,
  toDecimal,
} from "../../common/helpers/decimal.helper";
import { getMonthDateRange, getYearDateRange } from "../../common/utils/date.util";
import { AccountsService } from "../accounts/accounts.service";
import { aggregateTransactionsForPeriod } from "../reports/report-aggregation.helper";
import { DashboardPeriodQuery } from "./dashboard.interface";
import { DashboardRepository } from "./dashboard.repository";

export class DashboardService {
  constructor(
    private readonly dashboardRepository: DashboardRepository,
    private readonly accountsService: AccountsService,
  ) {}

  async getDashboard(userId: string, query: DashboardPeriodQuery = {}) {
    const now = new Date();
    const targetYear = query.year ?? now.getUTCFullYear();
    const targetMonth = query.month ?? now.getUTCMonth() + 1;

    let periodStart: Date;
    let periodEnd: Date;

    if (query.startDate || query.endDate) {
      const monthRange = getMonthDateRange(targetYear, targetMonth);
      periodStart = query.startDate ?? monthRange.start;
      periodEnd = query.endDate ?? monthRange.end;
    } else if (query.year && !query.month) {
      const yearRange = getYearDateRange(targetYear);
      periodStart = yearRange.start;
      periodEnd = yearRange.end;
    } else {
      const monthRange = getMonthDateRange(targetYear, targetMonth);
      periodStart = monthRange.start;
      periodEnd = monthRange.end;
    }

    const yearRange = getYearDateRange(targetYear);

    const [accountSummary, debtRec, periodTxs, yearTxs] = await Promise.all([
      this.accountsService.getSummary(userId),
      this.dashboardRepository.findDebtsAndReceivablesSummary(userId),
      this.dashboardRepository.findConfirmedTransactionsInRange(
        userId,
        periodStart,
        periodEnd,
      ),
      this.dashboardRepository.findConfirmedTransactionsInRange(
        userId,
        yearRange.start,
        yearRange.end,
      ),
    ]);

    const periodAgg = aggregateTransactionsForPeriod(periodTxs);

    const outstandingDebt = toDecimal(debtRec.outstandingDebt);
    const outstandingReceivable = toDecimal(debtRec.outstandingReceivable);

    const totalAssets = addDecimal(accountSummary.totalAssets, outstandingReceivable);
    const totalLiabilities = addDecimal(accountSummary.totalLiabilities, outstandingDebt);
    const netWorth = subDecimal(totalAssets, totalLiabilities);

    // Build 12-month cash flow series for targetYear
    const monthlyCashFlow = Array.from({ length: 12 }, (_, idx) => {
      const monthNumber = idx + 1;
      const monthTxs = yearTxs.filter(
        (t) => t.transactionDate.getUTCMonth() + 1 === monthNumber,
      );
      const agg = aggregateTransactionsForPeriod(monthTxs);
      return {
        month: monthNumber,
        year: targetYear,
        income: agg.totalIncome,
        expense: agg.totalExpense,
        netCashFlow: agg.netCashFlow,
      };
    });

    const cashBalance = accountSummary.byType[AccountType.CASH]?.totalBalance ?? "0.00";
    const bankBalance = accountSummary.byType[AccountType.BANK]?.totalBalance ?? "0.00";

    return {
      period: {
        startDate: periodStart,
        endDate: periodEnd,
        month: query.startDate || query.endDate ? null : query.year && !query.month ? null : targetMonth,
        year: targetYear,
      },
      financialSummary: {
        totalAssets: formatMoney(totalAssets),
        totalLiabilities: formatMoney(totalLiabilities),
        netWorth: formatMoney(netWorth),
        totalIncome: periodAgg.totalIncome,
        totalExpense: periodAgg.totalExpense,
        netCashFlow: periodAgg.netCashFlow,
        totalOutstandingDebt: formatMoney(outstandingDebt),
        totalOutstandingReceivable: formatMoney(outstandingReceivable),
      },
      accountSummary: {
        cashBalance,
        bankBalance,
        eWalletBalance: accountSummary.eWalletTotal,
        savingsBalance: accountSummary.savingsTotal,
        investmentBalance: accountSummary.investmentTotal,
        creditCardOutstanding: accountSummary.creditCardOutstandingTotal,
        availableCreditLimit: accountSummary.creditCardAvailableLimitTotal,
      },
      analytics: {
        incomeVsExpense: {
          income: periodAgg.totalIncome,
          expense: periodAgg.totalExpense,
          netCashFlow: periodAgg.netCashFlow,
          expenseRefunds: periodAgg.expenseRefunds,
          incomeRefunds: periodAgg.incomeRefunds,
        },
        expenseByCategory: periodAgg.expenseByCategory,
        incomeByCategory: periodAgg.incomeByCategory,
        expenseByAccountType: periodAgg.expenseByAccountType,
        incomeByAccount: periodAgg.incomeByAccount,
        monthlyCashFlow,
        topExpenseCategories: periodAgg.topExpenseCategories,
      },
    };
  }
}
