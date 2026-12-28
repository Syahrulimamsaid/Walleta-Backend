import { PrismaClient } from "../../../generated/prisma/client";
import { LedgerEntryType, TransactionStatus } from "../../../generated/prisma/enums";
import { formatMoney } from "../../common/helpers/decimal.helper";
import { getMonthDateRange, getYearDateRange } from "../../common/utils/date.util";
import { DbClient, Prisma } from "../../database/prisma";
import { TransactionDto, TransactionFilterQuery } from "./transactions.interface";

export const TRANSACTION_INCLUDE = {
  account: { select: { id: true, name: true, accountType: true } },
  destinationAccount: { select: { id: true, name: true, accountType: true } },
  category: { select: { id: true, name: true, type: true } },
  subcategory: { select: { id: true, name: true, type: true } },
  entries: { orderBy: { createdAt: "asc" as const } },
} as const;

export type TransactionWithRelations = Prisma.TransactionGetPayload<{
  include: typeof TRANSACTION_INCLUDE;
}>;

export function mapTransactionToDto(tx: TransactionWithRelations): TransactionDto {
  return {
    id: tx.id,
    userId: tx.userId,
    accountId: tx.accountId,
    destinationAccountId: tx.destinationAccountId,
    transactionType: tx.transactionType,
    categoryId: tx.categoryId,
    subcategoryId: tx.subcategoryId,
    amount: formatMoney(tx.amount),
    transactionDate: tx.transactionDate,
    description: tx.description,
    notes: tx.notes,
    source: tx.source,
    status: tx.status,
    referenceId: tx.referenceId,
    parentTransactionId: tx.parentTransactionId,
    createdAt: tx.createdAt,
    updatedAt: tx.updatedAt,
    account: tx.account,
    destinationAccount: tx.destinationAccount,
    category: tx.category,
    subcategory: tx.subcategory,
    entries: tx.entries.map((entry) => ({
      id: entry.id,
      accountId: entry.accountId,
      entryType: entry.entryType,
      amount: formatMoney(entry.amount),
      balanceDelta: formatMoney(entry.balanceDelta),
      balanceBefore: formatMoney(entry.balanceBefore),
      balanceAfter: formatMoney(entry.balanceAfter),
      description: entry.description,
      createdAt: entry.createdAt,
    })),
  };
}

export class TransactionsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    data: Prisma.TransactionUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<TransactionWithRelations> {
    return db.transaction.create({
      data,
      include: TRANSACTION_INCLUDE,
    });
  }

  async findByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<TransactionWithRelations | null> {
    return db.transaction.findFirst({
      where: { id, userId },
      include: TRANSACTION_INCLUDE,
    });
  }

  async findMany(
    userId: string,
    filter: TransactionFilterQuery,
    pagination: { skip: number; limit: number },
    db: DbClient = this.prisma,
  ): Promise<{ items: TransactionWithRelations[]; total: number }> {
    let dateFilter: Prisma.DateTimeFilter | undefined;

    if (filter.startDate || filter.endDate) {
      dateFilter = {
        ...(filter.startDate ? { gte: filter.startDate } : {}),
        ...(filter.endDate ? { lte: filter.endDate } : {}),
      };
    } else if (filter.year && filter.month) {
      const range = getMonthDateRange(filter.year, filter.month);
      dateFilter = { gte: range.start, lte: range.end };
    } else if (filter.year) {
      const range = getYearDateRange(filter.year);
      dateFilter = { gte: range.start, lte: range.end };
    } else if (filter.month) {
      const currentYear = new Date().getUTCFullYear();
      const range = getMonthDateRange(currentYear, filter.month);
      dateFilter = { gte: range.start, lte: range.end };
    }

    const where: Prisma.TransactionWhereInput = {
      userId,
      ...(filter.transactionType ? { transactionType: filter.transactionType } : {}),
      ...(filter.categoryId ? { categoryId: filter.categoryId } : {}),
      ...(filter.subcategoryId ? { subcategoryId: filter.subcategoryId } : {}),
      ...(filter.accountId
        ? { OR: [{ accountId: filter.accountId }, { destinationAccountId: filter.accountId }] }
        : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.source ? { source: filter.source } : {}),
      ...(dateFilter ? { transactionDate: dateFilter } : {}),
      ...(filter.search
        ? {
            OR: [
              { description: { contains: filter.search, mode: "insensitive" } },
              { notes: { contains: filter.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const sortBy = filter.sortBy ?? "transactionDate";
    const sortOrder = filter.sortOrder ?? "desc";

    const [items, total] = await Promise.all([
      db.transaction.findMany({
        where,
        include: TRANSACTION_INCLUDE,
        orderBy: [{ [sortBy]: sortOrder }, { createdAt: "desc" }],
        skip: pagination.skip,
        take: pagination.limit,
      }),
      db.transaction.count({ where }),
    ]);

    return { items, total };
  }

  async updateById(
    id: string,
    data: Prisma.TransactionUncheckedUpdateInput,
    db: DbClient = this.prisma,
  ): Promise<TransactionWithRelations> {
    return db.transaction.update({
      where: { id },
      data,
      include: TRANSACTION_INCLUDE,
    });
  }

  async deleteById(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.transaction.delete({ where: { id } });
  }

  async createEntry(
    data: {
      transactionId: string;
      userId: string;
      accountId: string;
      entryType: LedgerEntryType;
      amount: Prisma.Decimal;
      balanceDelta: Prisma.Decimal;
      balanceBefore: Prisma.Decimal;
      balanceAfter: Prisma.Decimal;
      description?: string | null;
    },
    db: DbClient,
  ) {
    return db.transactionEntry.create({ data });
  }

  async deleteEntriesByTransactionId(transactionId: string, db: DbClient): Promise<void> {
    await db.transactionEntry.deleteMany({
      where: { transactionId },
    });
  }

  async sumRefundsForParent(
    parentTransactionId: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<Prisma.Decimal> {
    const agg = await db.transaction.aggregate({
      where: {
        parentTransactionId,
        userId,
        transactionType: "REFUND",
        status: { not: TransactionStatus.CANCELLED },
      },
      _sum: { amount: true },
    });
    return agg._sum.amount ?? new Prisma.Decimal(0);
  }
}
