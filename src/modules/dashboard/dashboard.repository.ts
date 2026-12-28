import { PrismaClient } from "../../../generated/prisma/client";
import { TransactionStatus } from "../../../generated/prisma/enums";
import { DbClient } from "../../database/prisma";

export class DashboardRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findConfirmedTransactionsInRange(
    userId: string,
    start: Date,
    end: Date,
    db: DbClient = this.prisma,
  ) {
    return db.transaction.findMany({
      where: {
        userId,
        status: TransactionStatus.CONFIRMED,
        transactionDate: { gte: start, lte: end },
      },
      include: {
        account: { select: { id: true, name: true, accountType: true } },
        category: { select: { id: true, name: true, type: true } },
        subcategory: { select: { id: true, name: true, type: true } },
        parentTransaction: { select: { transactionType: true } },
      },
      orderBy: { transactionDate: "asc" },
    });
  }

  async findDebtsAndReceivablesSummary(userId: string, db: DbClient = this.prisma) {
    const [debtAgg, receivableAgg] = await Promise.all([
      db.debt.aggregate({
        where: { userId, remainingAmount: { gt: 0 } },
        _sum: { remainingAmount: true },
      }),
      db.receivable.aggregate({
        where: { userId, remainingAmount: { gt: 0 } },
        _sum: { remainingAmount: true },
      }),
    ]);

    return {
      outstandingDebt: debtAgg._sum.remainingAmount ?? 0,
      outstandingReceivable: receivableAgg._sum.remainingAmount ?? 0,
    };
  }
}
