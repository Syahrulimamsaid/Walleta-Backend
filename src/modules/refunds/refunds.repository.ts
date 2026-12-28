import { PrismaClient } from "../../../generated/prisma/client";
import { TransactionType } from "../../../generated/prisma/enums";
import { DbClient, Prisma } from "../../database/prisma";
import { TRANSACTION_INCLUDE, TransactionWithRelations } from "../transactions/transactions.repository";

export class RefundsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findMany(
    userId: string,
    filter: { originalTransactionId?: string; accountId?: string },
    pagination: { skip: number; limit: number },
    db: DbClient = this.prisma,
  ): Promise<{ items: TransactionWithRelations[]; total: number }> {
    const where: Prisma.TransactionWhereInput = {
      userId,
      transactionType: TransactionType.REFUND,
      ...(filter.originalTransactionId
        ? { parentTransactionId: filter.originalTransactionId }
        : {}),
      ...(filter.accountId ? { accountId: filter.accountId } : {}),
    };

    const [items, total] = await Promise.all([
      db.transaction.findMany({
        where,
        include: {
          ...TRANSACTION_INCLUDE,
          parentTransaction: {
            select: {
              id: true,
              transactionType: true,
              amount: true,
              description: true,
              transactionDate: true,
            },
          },
        },
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
        skip: pagination.skip,
        take: pagination.limit,
      }),
      db.transaction.count({ where }),
    ]);

    return { items, total };
  }

  async findByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ) {
    return db.transaction.findFirst({
      where: {
        id,
        userId,
        transactionType: TransactionType.REFUND,
      },
      include: {
        ...TRANSACTION_INCLUDE,
        parentTransaction: {
          select: {
            id: true,
            transactionType: true,
            amount: true,
            description: true,
            transactionDate: true,
            categoryId: true,
            subcategoryId: true,
          },
        },
      },
    });
  }
}
