import { PrismaClient } from "../../../generated/prisma/client";
import { AccountType, TransactionStatus } from "../../../generated/prisma/enums";
import { DbClient } from "../../database/prisma";

export class ReportsRepository {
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

  async findTransfersInRange(
    userId: string,
    start: Date,
    end: Date,
    db: DbClient = this.prisma,
  ) {
    return db.transfer.findMany({
      where: {
        userId,
        transferDate: { gte: start, lte: end },
      },
      include: {
        sourceAccount: { select: { id: true, name: true, accountType: true } },
        destinationAccount: { select: { id: true, name: true, accountType: true } },
      },
      orderBy: { transferDate: "desc" },
    });
  }

  async findCreditCardAccounts(userId: string, db: DbClient = this.prisma) {
    return db.account.findMany({
      where: { userId, accountType: AccountType.CREDIT_CARD, isActive: true },
      orderBy: { name: "asc" },
    });
  }
}
