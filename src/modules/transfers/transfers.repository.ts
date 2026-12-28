import { PrismaClient } from "../../../generated/prisma/client";
import { formatMoney } from "../../common/helpers/decimal.helper";
import { DbClient, Prisma } from "../../database/prisma";
import { TransferDto } from "./transfers.interface";

const TRANSFER_INCLUDE = {
  sourceAccount: { select: { id: true, name: true, accountType: true } },
  destinationAccount: { select: { id: true, name: true, accountType: true } },
} as const;

type TransferWithRelations = Prisma.TransferGetPayload<{
  include: typeof TRANSFER_INCLUDE;
}>;

export function mapTransferToDto(t: TransferWithRelations): TransferDto {
  return {
    id: t.id,
    userId: t.userId,
    sourceAccountId: t.sourceAccountId,
    destinationAccountId: t.destinationAccountId,
    amount: formatMoney(t.amount),
    fee: formatMoney(t.fee),
    transferDate: t.transferDate,
    description: t.description,
    transactionId: t.transactionId,
    feeTransactionId: t.feeTransactionId,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    sourceAccount: t.sourceAccount,
    destinationAccount: t.destinationAccount,
  };
}

export class TransfersRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    data: Prisma.TransferUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<TransferWithRelations> {
    return db.transfer.create({
      data,
      include: TRANSFER_INCLUDE,
    });
  }

  async findByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<TransferWithRelations | null> {
    return db.transfer.findFirst({
      where: { id, userId },
      include: TRANSFER_INCLUDE,
    });
  }

  async findMany(
    userId: string,
    filter: { accountId?: string; startDate?: Date; endDate?: Date },
    pagination: { skip: number; limit: number },
    db: DbClient = this.prisma,
  ) {
    const where: Prisma.TransferWhereInput = {
      userId,
      ...(filter.accountId
        ? {
            OR: [
              { sourceAccountId: filter.accountId },
              { destinationAccountId: filter.accountId },
            ],
          }
        : {}),
      ...(filter.startDate || filter.endDate
        ? {
            transferDate: {
              ...(filter.startDate ? { gte: filter.startDate } : {}),
              ...(filter.endDate ? { lte: filter.endDate } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.transfer.findMany({
        where,
        include: TRANSFER_INCLUDE,
        orderBy: [{ transferDate: "desc" }, { createdAt: "desc" }],
        skip: pagination.skip,
        take: pagination.limit,
      }),
      db.transfer.count({ where }),
    ]);

    return { items, total };
  }

  async deleteById(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.transfer.delete({ where: { id } });
  }
}
