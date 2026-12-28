import { PrismaClient } from "../../../generated/prisma/client";
import { DebtStatus, ReceivableStatus } from "../../../generated/prisma/enums";
import { formatMoney, toDecimal } from "../../common/helpers/decimal.helper";
import { DbClient, Prisma } from "../../database/prisma";
import { DebtDto, ReceivableDto } from "./debts.interface";

const DEBT_INCLUDE = {
  account: { select: { id: true, name: true, accountType: true } },
  payments: { orderBy: { paymentDate: "desc" as const } },
} as const;

const RECEIVABLE_INCLUDE = {
  account: { select: { id: true, name: true, accountType: true } },
  collections: { orderBy: { collectionDate: "desc" as const } },
} as const;

type DebtWithRelations = Prisma.DebtGetPayload<{ include: typeof DEBT_INCLUDE }>;
type ReceivableWithRelations = Prisma.ReceivableGetPayload<{
  include: typeof RECEIVABLE_INCLUDE;
}>;

export function mapDebtToDto(debt: DebtWithRelations): DebtDto {
  const remaining = toDecimal(debt.remainingAmount);
  const isOverdue =
    remaining.gt(0) && debt.dueDate !== null && debt.dueDate < new Date();
  const effectiveStatus =
    isOverdue && debt.status !== DebtStatus.PAID ? DebtStatus.OVERDUE : debt.status;

  return {
    id: debt.id,
    userId: debt.userId,
    creditorName: debt.creditorName,
    principalAmount: formatMoney(debt.principalAmount),
    remainingAmount: formatMoney(debt.remainingAmount),
    interestRate: formatMoney(debt.interestRate),
    startDate: debt.startDate,
    dueDate: debt.dueDate,
    accountId: debt.accountId,
    description: debt.description,
    status: effectiveStatus,
    isOverdue,
    disbursementTransactionId: debt.disbursementTransactionId,
    createdAt: debt.createdAt,
    updatedAt: debt.updatedAt,
    account: debt.account,
    payments: debt.payments.map((p) => ({
      id: p.id,
      debtId: p.debtId,
      accountId: p.accountId,
      principalPaid: formatMoney(p.principalPaid),
      interestPaid: formatMoney(p.interestPaid),
      totalAmount: formatMoney(p.totalAmount),
      paymentDate: p.paymentDate,
      notes: p.notes,
      principalTransactionId: p.principalTransactionId,
      interestTransactionId: p.interestTransactionId,
      createdAt: p.createdAt,
    })),
  };
}

export function mapReceivableToDto(rec: ReceivableWithRelations): ReceivableDto {
  const remaining = toDecimal(rec.remainingAmount);
  const isOverdue =
    remaining.gt(0) && rec.dueDate !== null && rec.dueDate < new Date();
  const effectiveStatus =
    isOverdue && rec.status !== ReceivableStatus.SETTLED
      ? ReceivableStatus.OVERDUE
      : rec.status;

  return {
    id: rec.id,
    userId: rec.userId,
    debtorName: rec.debtorName,
    principalAmount: formatMoney(rec.principalAmount),
    remainingAmount: formatMoney(rec.remainingAmount),
    startDate: rec.startDate,
    dueDate: rec.dueDate,
    accountId: rec.accountId,
    description: rec.description,
    status: effectiveStatus,
    isOverdue,
    disbursementTransactionId: rec.disbursementTransactionId,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
    account: rec.account,
    collections: rec.collections.map((c) => ({
      id: c.id,
      receivableId: c.receivableId,
      accountId: c.accountId,
      principalCollected: formatMoney(c.principalCollected),
      interestCollected: formatMoney(c.interestCollected),
      totalAmount: formatMoney(c.totalAmount),
      collectionDate: c.collectionDate,
      notes: c.notes,
      principalTransactionId: c.principalTransactionId,
      interestTransactionId: c.interestTransactionId,
      createdAt: c.createdAt,
    })),
  };
}

export class DebtsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createDebt(
    data: Prisma.DebtUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<DebtWithRelations> {
    return db.debt.create({ data, include: DEBT_INCLUDE });
  }

  async findDebtByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<DebtWithRelations | null> {
    return db.debt.findFirst({ where: { id, userId }, include: DEBT_INCLUDE });
  }

  async findManyDebts(
    userId: string,
    filter: { status?: DebtStatus; overdueOnly?: boolean },
    pagination: { skip: number; limit: number },
    db: DbClient = this.prisma,
  ) {
    const now = new Date();
    const where: Prisma.DebtWhereInput = {
      userId,
      ...(filter.status && filter.status !== DebtStatus.OVERDUE
        ? { status: filter.status }
        : {}),
      ...(filter.status === DebtStatus.OVERDUE || filter.overdueOnly
        ? {
            remainingAmount: { gt: 0 },
            dueDate: { lt: now },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.debt.findMany({
        where,
        include: DEBT_INCLUDE,
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        skip: pagination.skip,
        take: pagination.limit,
      }),
      db.debt.count({ where }),
    ]);

    return { items, total };
  }

  async findAllDebtsForSummary(userId: string, db: DbClient = this.prisma) {
    return db.debt.findMany({
      where: { userId },
      include: DEBT_INCLUDE,
    });
  }

  async updateDebt(
    id: string,
    data: Prisma.DebtUncheckedUpdateInput,
    db: DbClient = this.prisma,
  ): Promise<DebtWithRelations> {
    return db.debt.update({ where: { id }, data, include: DEBT_INCLUDE });
  }

  async deleteDebt(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.debt.delete({ where: { id } });
  }

  async createDebtPayment(
    data: Prisma.DebtPaymentUncheckedCreateInput,
    db: DbClient = this.prisma,
  ) {
    return db.debtPayment.create({ data });
  }

  async createReceivable(
    data: Prisma.ReceivableUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<ReceivableWithRelations> {
    return db.receivable.create({ data, include: RECEIVABLE_INCLUDE });
  }

  async findReceivableByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<ReceivableWithRelations | null> {
    return db.receivable.findFirst({
      where: { id, userId },
      include: RECEIVABLE_INCLUDE,
    });
  }

  async findManyReceivables(
    userId: string,
    filter: { status?: ReceivableStatus; overdueOnly?: boolean },
    pagination: { skip: number; limit: number },
    db: DbClient = this.prisma,
  ) {
    const now = new Date();
    const where: Prisma.ReceivableWhereInput = {
      userId,
      ...(filter.status && filter.status !== ReceivableStatus.OVERDUE
        ? { status: filter.status }
        : {}),
      ...(filter.status === ReceivableStatus.OVERDUE || filter.overdueOnly
        ? {
            remainingAmount: { gt: 0 },
            dueDate: { lt: now },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.receivable.findMany({
        where,
        include: RECEIVABLE_INCLUDE,
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        skip: pagination.skip,
        take: pagination.limit,
      }),
      db.receivable.count({ where }),
    ]);

    return { items, total };
  }

  async findAllReceivablesForSummary(userId: string, db: DbClient = this.prisma) {
    return db.receivable.findMany({
      where: { userId },
      include: RECEIVABLE_INCLUDE,
    });
  }

  async updateReceivable(
    id: string,
    data: Prisma.ReceivableUncheckedUpdateInput,
    db: DbClient = this.prisma,
  ): Promise<ReceivableWithRelations> {
    return db.receivable.update({
      where: { id },
      data,
      include: RECEIVABLE_INCLUDE,
    });
  }

  async deleteReceivable(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.receivable.delete({ where: { id } });
  }

  async createReceivableCollection(
    data: Prisma.ReceivableCollectionUncheckedCreateInput,
    db: DbClient = this.prisma,
  ) {
    return db.receivableCollection.create({ data });
  }
}
