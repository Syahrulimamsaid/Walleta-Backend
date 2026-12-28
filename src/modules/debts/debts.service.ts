import {
  CategoryType,
  DebtStatus,
  ReceivableStatus,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";
import {
  BadRequestException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import {
  addDecimal,
  formatMoney,
  subDecimal,
  toDecimal,
  ZERO,
} from "../../common/helpers/decimal.helper";
import { parsePagination } from "../../common/helpers/pagination.helper";
import { DbClient, PrismaClient } from "../../database/prisma";
import { TransactionsService } from "../transactions/transactions.service";
import {
  CreateDebtInput,
  CreateReceivableInput,
  DebtDto,
  ReceivableDto,
  RecordDebtRepaymentInput,
  RecordReceivableCollectionInput,
  UpdateDebtInput,
  UpdateReceivableInput,
} from "./debts.interface";
import {
  DebtsRepository,
  mapDebtToDto,
  mapReceivableToDto,
} from "./debts.repository";

export class DebtsService {
  constructor(
    private readonly debtsRepository: DebtsRepository,
    private readonly transactionsService: TransactionsService,
    private readonly prisma: PrismaClient,
  ) {}

  // ==================== DEBTS ====================

  async createDebt(userId: string, input: CreateDebtInput): Promise<DebtDto> {
    const principal = toDecimal(input.principalAmount);
    const interestRate = toDecimal(input.interestRate ?? 0);
    const startDate = input.startDate ? new Date(input.startDate) : new Date();
    const dueDate = input.dueDate ? new Date(input.dueDate) : null;
    const shouldDisburse = input.recordDisbursement !== false;

    return this.prisma.$transaction(async (tx) => {
      let disbursementTxId: string | null = null;
      if (shouldDisburse) {
        const createdTx = await this.transactionsService.createInTransaction(tx, userId, {
          accountId: input.accountId,
          transactionType: TransactionType.DEBT_DISBURSEMENT,
          amount: principal,
          transactionDate: startDate,
          description: input.description ?? `Debt disbursement from ${input.creditorName}`,
          source: TransactionSource.MANUAL,
          status: TransactionStatus.CONFIRMED,
        });
        disbursementTxId = createdTx.id;
      } else {
        const account = await tx.account.findFirst({
          where: { id: input.accountId, userId },
        });
        if (!account) {
          throw new NotFoundException("Account not found");
        }
      }

      const initialStatus =
        dueDate && dueDate < new Date() ? DebtStatus.OVERDUE : DebtStatus.ACTIVE;

      const debt = await this.debtsRepository.createDebt(
        {
          userId,
          creditorName: input.creditorName,
          principalAmount: principal,
          remainingAmount: principal,
          interestRate,
          startDate,
          dueDate,
          accountId: input.accountId,
          description: input.description ?? null,
          status: initialStatus,
          disbursementTransactionId: disbursementTxId,
        },
        tx,
      );

      return mapDebtToDto(debt);
    });
  }

  async findAllDebts(
    userId: string,
    query: { status?: DebtStatus; overdueOnly?: boolean; page?: number; limit?: number },
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total } = await this.debtsRepository.findManyDebts(
      userId,
      { status: query.status, overdueOnly: query.overdueOnly },
      { skip, limit },
    );

    return {
      items: items.map(mapDebtToDto),
      total,
      page,
      limit,
    };
  }

  async findDebtById(userId: string, id: string): Promise<DebtDto> {
    const debt = await this.debtsRepository.findDebtByIdAndUser(id, userId);
    if (!debt) {
      throw new NotFoundException("Debt not found");
    }
    return mapDebtToDto(debt);
  }

  async updateDebt(
    userId: string,
    id: string,
    input: UpdateDebtInput,
  ): Promise<DebtDto> {
    const existing = await this.debtsRepository.findDebtByIdAndUser(id, userId);
    if (!existing) {
      throw new NotFoundException("Debt not found");
    }

    const updated = await this.debtsRepository.updateDebt(id, {
      ...(input.creditorName !== undefined ? { creditorName: input.creditorName } : {}),
      ...(input.interestRate !== undefined
        ? { interestRate: toDecimal(input.interestRate) }
        : {}),
      ...(input.dueDate !== undefined
        ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
        : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    });

    return mapDebtToDto(updated);
  }

  async deleteDebt(userId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await this.debtsRepository.findDebtByIdAndUser(id, userId, tx);
      if (!existing) {
        throw new NotFoundException("Debt not found");
      }

      if (existing.payments.length > 0) {
        throw new BadRequestException(
          "Cannot delete a debt with recorded payment history",
        );
      }

      if (existing.disbursementTransactionId) {
        const txExists = await tx.transaction.findFirst({
          where: { id: existing.disbursementTransactionId, userId },
        });
        if (txExists) {
          await this.transactionsService.deleteInTransaction(
            tx,
            userId,
            existing.disbursementTransactionId,
          );
        }
      }

      await this.debtsRepository.deleteDebt(id, tx);
    });
  }

  async recordDebtRepayment(
    userId: string,
    debtId: string,
    input: RecordDebtRepaymentInput,
  ): Promise<DebtDto> {
    const principalPaid = toDecimal(input.principalPaid);
    const interestPaid = toDecimal(input.interestPaid ?? 0);

    if (principalPaid.lte(ZERO) && interestPaid.lte(ZERO)) {
      throw new BadRequestException(
        "Either principalPaid or interestPaid must be greater than zero",
      );
    }

    const paymentDate = input.paymentDate ? new Date(input.paymentDate) : new Date();

    return this.prisma.$transaction(async (tx) => {
      const debt = await this.debtsRepository.findDebtByIdAndUser(debtId, userId, tx);
      if (!debt) {
        throw new NotFoundException("Debt not found");
      }

      if (debt.status === DebtStatus.PAID || toDecimal(debt.remainingAmount).lte(ZERO)) {
        throw new BadRequestException("Debt has already been paid in full");
      }

      const currentRemaining = toDecimal(debt.remainingAmount);
      if (principalPaid.gt(currentRemaining)) {
        throw new BadRequestException(
          `Principal payment (${formatMoney(principalPaid)}) exceeds remaining debt (${formatMoney(currentRemaining)})`,
        );
      }

      let principalTxId: string | null = null;
      if (principalPaid.gt(ZERO)) {
        const principalTx = await this.transactionsService.createInTransaction(tx, userId, {
          accountId: input.accountId,
          transactionType: TransactionType.DEBT_REPAYMENT,
          amount: principalPaid,
          transactionDate: paymentDate,
          description: `Debt principal repayment to ${debt.creditorName}`,
          notes: input.notes ?? null,
          referenceId: debt.id,
          source: TransactionSource.MANUAL,
          status: TransactionStatus.CONFIRMED,
        });
        principalTxId = principalTx.id;
      }

      let interestTxId: string | null = null;
      if (interestPaid.gt(ZERO)) {
        const interestCat = await this.resolveCategory(
          tx,
          userId,
          CategoryType.EXPENSE,
          "Loan Interest",
          "Bills",
          input.interestCategoryId,
        );
        const interestTx = await this.transactionsService.createInTransaction(tx, userId, {
          accountId: input.accountId,
          transactionType: TransactionType.EXPENSE,
          categoryId: interestCat.categoryId,
          subcategoryId: interestCat.subcategoryId,
          amount: interestPaid,
          transactionDate: paymentDate,
          description: `Loan interest payment to ${debt.creditorName}`,
          notes: input.notes ?? null,
          referenceId: debt.id,
          source: TransactionSource.MANUAL,
          status: TransactionStatus.CONFIRMED,
        });
        interestTxId = interestTx.id;
      }

      const nextRemaining = subDecimal(currentRemaining, principalPaid);
      let nextStatus: DebtStatus;
      if (nextRemaining.eq(ZERO)) {
        nextStatus = DebtStatus.PAID;
      } else if (debt.dueDate && debt.dueDate < new Date()) {
        nextStatus = DebtStatus.OVERDUE;
      } else if (nextRemaining.lt(toDecimal(debt.principalAmount))) {
        nextStatus = DebtStatus.PARTIAL;
      } else {
        nextStatus = DebtStatus.ACTIVE;
      }

      await this.debtsRepository.createDebtPayment(
        {
          debtId: debt.id,
          userId,
          accountId: input.accountId,
          principalPaid,
          interestPaid,
          totalAmount: addDecimal(principalPaid, interestPaid),
          paymentDate,
          notes: input.notes ?? null,
          principalTransactionId: principalTxId,
          interestTransactionId: interestTxId,
        },
        tx,
      );

      const updated = await this.debtsRepository.updateDebt(
        debt.id,
        {
          remainingAmount: nextRemaining,
          status: nextStatus,
        },
        tx,
      );

      return mapDebtToDto(updated);
    });
  }

  async getDebtPayments(userId: string, debtId: string) {
    const debt = await this.findDebtById(userId, debtId);
    return debt.payments ?? [];
  }

  async getDebtSummary(userId: string) {
    const debts = await this.debtsRepository.findAllDebtsForSummary(userId);
    let totalPrincipal = ZERO;
    let totalRemaining = ZERO;
    let totalPaid = ZERO;
    let overdueCount = 0;

    for (const d of debts) {
      const dto = mapDebtToDto(d);
      totalPrincipal = addDecimal(totalPrincipal, dto.principalAmount);
      totalRemaining = addDecimal(totalRemaining, dto.remainingAmount);
      totalPaid = addDecimal(
        totalPaid,
        subDecimal(dto.principalAmount, dto.remainingAmount),
      );
      if (dto.isOverdue) overdueCount += 1;
    }

    return {
      totalCount: debts.length,
      overdueCount,
      totalPrincipal: formatMoney(totalPrincipal),
      totalRemaining: formatMoney(totalRemaining),
      totalPrincipalPaid: formatMoney(totalPaid),
    };
  }

  // ==================== RECEIVABLES ====================

  async createReceivable(
    userId: string,
    input: CreateReceivableInput,
  ): Promise<ReceivableDto> {
    const principal = toDecimal(input.principalAmount);
    const startDate = input.startDate ? new Date(input.startDate) : new Date();
    const dueDate = input.dueDate ? new Date(input.dueDate) : null;
    const shouldDisburse = input.recordDisbursement !== false;

    return this.prisma.$transaction(async (tx) => {
      let disbursementTxId: string | null = null;
      if (shouldDisburse) {
        const createdTx = await this.transactionsService.createInTransaction(tx, userId, {
          accountId: input.accountId,
          transactionType: TransactionType.RECEIVABLE_DISBURSEMENT,
          amount: principal,
          transactionDate: startDate,
          description: input.description ?? `Loan given to ${input.debtorName}`,
          source: TransactionSource.MANUAL,
          status: TransactionStatus.CONFIRMED,
        });
        disbursementTxId = createdTx.id;
      } else {
        const account = await tx.account.findFirst({
          where: { id: input.accountId, userId },
        });
        if (!account) {
          throw new NotFoundException("Account not found");
        }
      }

      const initialStatus =
        dueDate && dueDate < new Date()
          ? ReceivableStatus.OVERDUE
          : ReceivableStatus.ACTIVE;

      const rec = await this.debtsRepository.createReceivable(
        {
          userId,
          debtorName: input.debtorName,
          principalAmount: principal,
          remainingAmount: principal,
          startDate,
          dueDate,
          accountId: input.accountId,
          description: input.description ?? null,
          status: initialStatus,
          disbursementTransactionId: disbursementTxId,
        },
        tx,
      );

      return mapReceivableToDto(rec);
    });
  }

  async findAllReceivables(
    userId: string,
    query: {
      status?: ReceivableStatus;
      overdueOnly?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total } = await this.debtsRepository.findManyReceivables(
      userId,
      { status: query.status, overdueOnly: query.overdueOnly },
      { skip, limit },
    );

    return {
      items: items.map(mapReceivableToDto),
      total,
      page,
      limit,
    };
  }

  async findReceivableById(userId: string, id: string): Promise<ReceivableDto> {
    const rec = await this.debtsRepository.findReceivableByIdAndUser(id, userId);
    if (!rec) {
      throw new NotFoundException("Receivable not found");
    }
    return mapReceivableToDto(rec);
  }

  async updateReceivable(
    userId: string,
    id: string,
    input: UpdateReceivableInput,
  ): Promise<ReceivableDto> {
    const existing = await this.debtsRepository.findReceivableByIdAndUser(id, userId);
    if (!existing) {
      throw new NotFoundException("Receivable not found");
    }

    const updated = await this.debtsRepository.updateReceivable(id, {
      ...(input.debtorName !== undefined ? { debtorName: input.debtorName } : {}),
      ...(input.dueDate !== undefined
        ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
        : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    });

    return mapReceivableToDto(updated);
  }

  async deleteReceivable(userId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await this.debtsRepository.findReceivableByIdAndUser(
        id,
        userId,
        tx,
      );
      if (!existing) {
        throw new NotFoundException("Receivable not found");
      }

      if (existing.collections.length > 0) {
        throw new BadRequestException(
          "Cannot delete a receivable with recorded collection history",
        );
      }

      if (existing.disbursementTransactionId) {
        const txExists = await tx.transaction.findFirst({
          where: { id: existing.disbursementTransactionId, userId },
        });
        if (txExists) {
          await this.transactionsService.deleteInTransaction(
            tx,
            userId,
            existing.disbursementTransactionId,
          );
        }
      }

      await this.debtsRepository.deleteReceivable(id, tx);
    });
  }

  async recordReceivableCollection(
    userId: string,
    receivableId: string,
    input: RecordReceivableCollectionInput,
  ): Promise<ReceivableDto> {
    const principalCollected = toDecimal(input.principalCollected);
    const interestCollected = toDecimal(input.interestCollected ?? 0);

    if (principalCollected.lte(ZERO) && interestCollected.lte(ZERO)) {
      throw new BadRequestException(
        "Either principalCollected or interestCollected must be greater than zero",
      );
    }

    const collectionDate = input.collectionDate
      ? new Date(input.collectionDate)
      : new Date();

    return this.prisma.$transaction(async (tx) => {
      const rec = await this.debtsRepository.findReceivableByIdAndUser(
        receivableId,
        userId,
        tx,
      );
      if (!rec) {
        throw new NotFoundException("Receivable not found");
      }

      if (
        rec.status === ReceivableStatus.SETTLED ||
        toDecimal(rec.remainingAmount).lte(ZERO)
      ) {
        throw new BadRequestException("Receivable has already been settled in full");
      }

      const currentRemaining = toDecimal(rec.remainingAmount);
      if (principalCollected.gt(currentRemaining)) {
        throw new BadRequestException(
          `Principal collected (${formatMoney(principalCollected)}) exceeds remaining receivable (${formatMoney(currentRemaining)})`,
        );
      }

      let principalTxId: string | null = null;
      if (principalCollected.gt(ZERO)) {
        const principalTx = await this.transactionsService.createInTransaction(tx, userId, {
          accountId: input.accountId,
          transactionType: TransactionType.RECEIVABLE_COLLECTION,
          amount: principalCollected,
          transactionDate: collectionDate,
          description: `Receivable principal collection from ${rec.debtorName}`,
          notes: input.notes ?? null,
          referenceId: rec.id,
          source: TransactionSource.MANUAL,
          status: TransactionStatus.CONFIRMED,
        });
        principalTxId = principalTx.id;
      }

      let interestTxId: string | null = null;
      if (interestCollected.gt(ZERO)) {
        const interestCat = await this.resolveCategory(
          tx,
          userId,
          CategoryType.INCOME,
          "Interest Income",
          "Other Income",
          input.interestCategoryId,
        );
        const interestTx = await this.transactionsService.createInTransaction(tx, userId, {
          accountId: input.accountId,
          transactionType: TransactionType.INCOME,
          categoryId: interestCat.categoryId,
          subcategoryId: interestCat.subcategoryId,
          amount: interestCollected,
          transactionDate: collectionDate,
          description: `Receivable interest income from ${rec.debtorName}`,
          notes: input.notes ?? null,
          referenceId: rec.id,
          source: TransactionSource.MANUAL,
          status: TransactionStatus.CONFIRMED,
        });
        interestTxId = interestTx.id;
      }

      const nextRemaining = subDecimal(currentRemaining, principalCollected);
      let nextStatus: ReceivableStatus;
      if (nextRemaining.eq(ZERO)) {
        nextStatus = ReceivableStatus.SETTLED;
      } else if (rec.dueDate && rec.dueDate < new Date()) {
        nextStatus = ReceivableStatus.OVERDUE;
      } else if (nextRemaining.lt(toDecimal(rec.principalAmount))) {
        nextStatus = ReceivableStatus.PARTIAL;
      } else {
        nextStatus = ReceivableStatus.ACTIVE;
      }

      await this.debtsRepository.createReceivableCollection(
        {
          receivableId: rec.id,
          userId,
          accountId: input.accountId,
          principalCollected,
          interestCollected,
          totalAmount: addDecimal(principalCollected, interestCollected),
          collectionDate,
          notes: input.notes ?? null,
          principalTransactionId: principalTxId,
          interestTransactionId: interestTxId,
        },
        tx,
      );

      const updated = await this.debtsRepository.updateReceivable(
        rec.id,
        {
          remainingAmount: nextRemaining,
          status: nextStatus,
        },
        tx,
      );

      return mapReceivableToDto(updated);
    });
  }

  async getReceivableCollections(userId: string, receivableId: string) {
    const rec = await this.findReceivableById(userId, receivableId);
    return rec.collections ?? [];
  }

  async getReceivableSummary(userId: string) {
    const recs = await this.debtsRepository.findAllReceivablesForSummary(userId);
    let totalPrincipal = ZERO;
    let totalRemaining = ZERO;
    let totalCollected = ZERO;
    let overdueCount = 0;

    for (const r of recs) {
      const dto = mapReceivableToDto(r);
      totalPrincipal = addDecimal(totalPrincipal, dto.principalAmount);
      totalRemaining = addDecimal(totalRemaining, dto.remainingAmount);
      totalCollected = addDecimal(
        totalCollected,
        subDecimal(dto.principalAmount, dto.remainingAmount),
      );
      if (dto.isOverdue) overdueCount += 1;
    }

    return {
      totalCount: recs.length,
      overdueCount,
      totalPrincipal: formatMoney(totalPrincipal),
      totalRemaining: formatMoney(totalRemaining),
      totalPrincipalCollected: formatMoney(totalCollected),
    };
  }

  private async resolveCategory(
    db: DbClient,
    userId: string,
    type: CategoryType,
    subName: string,
    parentName: string,
    providedId?: string,
  ): Promise<{ categoryId: string; subcategoryId: string | null }> {
    if (providedId) {
      const cat = await db.category.findFirst({
        where: { id: providedId, userId, deletedAt: null, isActive: true },
      });
      if (!cat || cat.type !== type) {
        throw new BadRequestException(`Invalid ${type} category`);
      }
      if (cat.parentId) {
        return { categoryId: cat.parentId, subcategoryId: cat.id };
      }
      return { categoryId: cat.id, subcategoryId: null };
    }

    const sub = await db.category.findFirst({
      where: {
        userId,
        type,
        name: { equals: subName, mode: "insensitive" },
        parentId: { not: null },
        deletedAt: null,
        isActive: true,
      },
    });
    if (sub && sub.parentId) {
      return { categoryId: sub.parentId, subcategoryId: sub.id };
    }

    let parent = await db.category.findFirst({
      where: {
        userId,
        type,
        parentId: null,
        name: { equals: parentName, mode: "insensitive" },
        deletedAt: null,
        isActive: true,
      },
    });

    if (!parent) {
      parent = await db.category.create({
        data: {
          userId,
          name: parentName,
          type,
          isSystem: true,
          isActive: true,
        },
      });
    }

    const createdSub = await db.category.create({
      data: {
        userId,
        parentId: parent.id,
        name: subName,
        type,
        isSystem: true,
        isActive: true,
      },
    });

    return { categoryId: parent.id, subcategoryId: createdSub.id };
  }
}
