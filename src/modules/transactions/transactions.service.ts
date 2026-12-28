import {
  CategoryType,
  LedgerEntryType,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import {
  addDecimal,
  formatMoney,
  toDecimal,
} from "../../common/helpers/decimal.helper";
import { parsePagination } from "../../common/helpers/pagination.helper";
import { AuditService } from "../../common/services/audit.service";
import { DbClient, Prisma, PrismaClient } from "../../database/prisma";
import { AccountsRepository } from "../accounts/accounts.repository";
import { CategoriesRepository } from "../categories/categories.repository";
import {
  CreateTransactionInput,
  TransactionDto,
  TransactionFilterQuery,
  UpdateTransactionInput,
} from "./transactions.interface";
import {
  mapTransactionToDto,
  TransactionsRepository,
  TransactionWithRelations,
} from "./transactions.repository";

export class TransactionsService {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly auditService: AuditService,
    private readonly prisma: PrismaClient,
  ) {}

  async create(userId: string, input: CreateTransactionInput): Promise<TransactionDto> {
    return this.prisma.$transaction((tx) => this.createInTransaction(tx, userId, input));
  }

  async createInTransaction(
    db: DbClient,
    userId: string,
    input: CreateTransactionInput,
  ): Promise<TransactionDto> {
    const amount = toDecimal(input.amount);
    if (!amount.gt(0)) {
      throw new BadRequestException("Amount must be greater than zero");
    }

    const status = input.status ?? TransactionStatus.CONFIRMED;
    const transactionDate = input.transactionDate
      ? new Date(input.transactionDate)
      : new Date();

    await this.validateTransactionReferences(db, userId, {
      accountId: input.accountId,
      destinationAccountId: input.destinationAccountId ?? null,
      transactionType: input.transactionType,
      categoryId: input.categoryId ?? null,
      subcategoryId: input.subcategoryId ?? null,
      parentTransactionId: input.parentTransactionId ?? null,
      amount,
    });

    const created = await this.transactionsRepository.create(
      {
        userId,
        accountId: input.accountId,
        destinationAccountId: input.destinationAccountId ?? null,
        transactionType: input.transactionType,
        categoryId: input.categoryId ?? null,
        subcategoryId: input.subcategoryId ?? null,
        amount,
        transactionDate,
        description: input.description ?? null,
        notes: input.notes ?? null,
        source: input.source ?? TransactionSource.MANUAL,
        status,
        referenceId: input.referenceId ?? null,
        parentTransactionId: input.parentTransactionId ?? null,
        recurringRuleId: input.recurringRuleId ?? null,
        recurringExecutionDate: input.recurringExecutionDate ?? null,
      },
      db,
    );

    if (status === TransactionStatus.CONFIRMED) {
      await this.applyLedgerEntries(
        db,
        created,
        input.adjustmentDirection ?? "INFLOW",
      );
    }

    const full = await this.transactionsRepository.findByIdAndUser(created.id, userId, db);
    const dto = mapTransactionToDto(full!);

    await this.auditService.record(db, {
      userId,
      entityType: "Transaction",
      entityId: created.id,
      action: "CREATE",
      afterData: {
        transactionType: dto.transactionType,
        amount: dto.amount,
        status: dto.status,
        accountId: dto.accountId,
        destinationAccountId: dto.destinationAccountId,
      },
    });

    return dto;
  }

  async findAll(userId: string, query: TransactionFilterQuery) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total } = await this.transactionsRepository.findMany(
      userId,
      query,
      { skip, limit },
    );

    return {
      items: items.map(mapTransactionToDto),
      total,
      page,
      limit,
    };
  }

  async findById(userId: string, id: string): Promise<TransactionDto> {
    const tx = await this.transactionsRepository.findByIdAndUser(id, userId);
    if (!tx) {
      throw new NotFoundException("Transaction not found");
    }
    return mapTransactionToDto(tx);
  }

  async update(
    userId: string,
    id: string,
    input: UpdateTransactionInput,
  ): Promise<TransactionDto> {
    return this.prisma.$transaction(async (db) => {
      const existing = await this.transactionsRepository.findByIdAndUser(id, userId, db);
      if (!existing) {
        throw new NotFoundException("Transaction not found");
      }

      if (existing.status === TransactionStatus.CANCELLED && input.status === TransactionStatus.CONFIRMED) {
        throw new BadRequestException("Cancelled transactions cannot be re-confirmed");
      }

      const nextType = input.transactionType ?? existing.transactionType;
      const nextAccountId = input.accountId ?? existing.accountId;
      const nextDestinationAccountId =
        input.destinationAccountId !== undefined
          ? input.destinationAccountId
          : existing.destinationAccountId;
      const nextCategoryId =
        input.categoryId !== undefined ? input.categoryId : existing.categoryId;
      const nextSubcategoryId =
        input.subcategoryId !== undefined ? input.subcategoryId : existing.subcategoryId;
      const nextAmount =
        input.amount !== undefined ? toDecimal(input.amount) : existing.amount;
      const nextStatus = input.status ?? existing.status;

      if (!nextAmount.gt(0)) {
        throw new BadRequestException("Amount must be greater than zero");
      }

      await this.validateTransactionReferences(db, userId, {
        accountId: nextAccountId,
        destinationAccountId: nextDestinationAccountId,
        transactionType: nextType,
        categoryId: nextCategoryId,
        subcategoryId: nextSubcategoryId,
        parentTransactionId: existing.parentTransactionId,
        amount: nextAmount,
        excludeTransactionId: existing.id,
      });

      const beforeSnapshot = {
        accountId: existing.accountId,
        destinationAccountId: existing.destinationAccountId,
        transactionType: existing.transactionType,
        amount: formatMoney(existing.amount),
        status: existing.status,
      };

      // Reverse existing ledger if it was CONFIRMED
      if (existing.status === TransactionStatus.CONFIRMED) {
        await this.reverseLedgerEntries(db, existing);
      }

      const updated = await this.transactionsRepository.updateById(
        id,
        {
          accountId: nextAccountId,
          destinationAccountId: nextDestinationAccountId,
          transactionType: nextType,
          categoryId: nextCategoryId,
          subcategoryId: nextSubcategoryId,
          amount: nextAmount,
          ...(input.transactionDate !== undefined
            ? { transactionDate: new Date(input.transactionDate) }
            : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          status: nextStatus,
        },
        db,
      );

      if (nextStatus === TransactionStatus.CONFIRMED) {
        await this.applyLedgerEntries(
          db,
          updated,
          input.adjustmentDirection ?? "INFLOW",
        );
      }

      const refreshed = await this.transactionsRepository.findByIdAndUser(id, userId, db);
      const dto = mapTransactionToDto(refreshed!);

      await this.auditService.record(db, {
        userId,
        entityType: "Transaction",
        entityId: id,
        action: "UPDATE",
        beforeData: beforeSnapshot,
        afterData: {
          accountId: dto.accountId,
          destinationAccountId: dto.destinationAccountId,
          transactionType: dto.transactionType,
          amount: dto.amount,
          status: dto.status,
        },
      });

      return dto;
    });
  }

  async confirm(userId: string, id: string): Promise<TransactionDto> {
    return this.prisma.$transaction(async (db) => {
      const existing = await this.transactionsRepository.findByIdAndUser(id, userId, db);
      if (!existing) {
        throw new NotFoundException("Transaction not found");
      }

      if (existing.status === TransactionStatus.CONFIRMED) {
        throw new ConflictException("Transaction has already been confirmed");
      }

      if (existing.status === TransactionStatus.CANCELLED) {
        throw new BadRequestException("Cancelled transaction cannot be confirmed");
      }

      const updated = await this.transactionsRepository.updateById(
        id,
        { status: TransactionStatus.CONFIRMED },
        db,
      );

      await this.applyLedgerEntries(db, updated, "INFLOW");

      const refreshed = await this.transactionsRepository.findByIdAndUser(id, userId, db);
      const dto = mapTransactionToDto(refreshed!);

      await this.auditService.record(db, {
        userId,
        entityType: "Transaction",
        entityId: id,
        action: "CONFIRM",
        beforeData: { status: TransactionStatus.PENDING },
        afterData: { status: TransactionStatus.CONFIRMED, amount: dto.amount },
      });

      return dto;
    });
  }

  async cancel(userId: string, id: string): Promise<TransactionDto> {
    return this.prisma.$transaction(async (db) => {
      const existing = await this.transactionsRepository.findByIdAndUser(id, userId, db);
      if (!existing) {
        throw new NotFoundException("Transaction not found");
      }

      if (existing.status === TransactionStatus.CANCELLED) {
        throw new ConflictException("Transaction is already cancelled");
      }

      if (existing.status === TransactionStatus.CONFIRMED) {
        await this.reverseLedgerEntries(db, existing);
      }

      await this.transactionsRepository.updateById(
        id,
        { status: TransactionStatus.CANCELLED },
        db,
      );

      const refreshed = await this.transactionsRepository.findByIdAndUser(id, userId, db);
      const dto = mapTransactionToDto(refreshed!);

      await this.auditService.record(db, {
        userId,
        entityType: "Transaction",
        entityId: id,
        action: "CANCEL",
        beforeData: { status: existing.status },
        afterData: { status: TransactionStatus.CANCELLED },
      });

      return dto;
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (db) => {
      await this.deleteInTransaction(db, userId, id);
    });
  }

  async deleteInTransaction(db: DbClient, userId: string, id: string): Promise<void> {
    const existing = await this.transactionsRepository.findByIdAndUser(id, userId, db);
    if (!existing) {
      throw new NotFoundException("Transaction not found");
    }

    if (existing.status === TransactionStatus.CONFIRMED) {
      await this.reverseLedgerEntries(db, existing);
    }

    await this.auditService.record(db, {
      userId,
      entityType: "Transaction",
      entityId: id,
      action: "DELETE",
      beforeData: {
        transactionType: existing.transactionType,
        amount: formatMoney(existing.amount),
        status: existing.status,
        accountId: existing.accountId,
      },
    });

    await this.transactionsRepository.deleteById(id, db);
  }

  private async validateTransactionReferences(
    db: DbClient,
    userId: string,
    params: {
      accountId: string;
      destinationAccountId: string | null;
      transactionType: TransactionType;
      categoryId: string | null;
      subcategoryId: string | null;
      parentTransactionId: string | null;
      amount: Prisma.Decimal;
      excludeTransactionId?: string;
    },
  ): Promise<void> {
    const primaryAccount = await this.accountsRepository.findByIdAndUser(
      params.accountId,
      userId,
      db,
    );
    if (!primaryAccount) {
      throw new NotFoundException("Account not found or does not belong to user");
    }
    if (!primaryAccount.isActive) {
      throw new BadRequestException("Account is inactive");
    }

    if (params.transactionType === TransactionType.TRANSFER) {
      if (!params.destinationAccountId) {
        throw new BadRequestException("destinationAccountId is required for TRANSFER");
      }
      if (params.destinationAccountId === params.accountId) {
        throw new BadRequestException("Cannot transfer to the same account");
      }
      if (params.categoryId || params.subcategoryId) {
        throw new BadRequestException(
          "TRANSFER cannot use income or expense categories",
        );
      }

      const destAccount = await this.accountsRepository.findByIdAndUser(
        params.destinationAccountId,
        userId,
        db,
      );
      if (!destAccount) {
        throw new NotFoundException("Destination account not found or does not belong to user");
      }
      if (!destAccount.isActive) {
        throw new BadRequestException("Destination account is inactive");
      }
    }

    if (
      params.transactionType === TransactionType.INCOME ||
      params.transactionType === TransactionType.EXPENSE
    ) {
      if (!params.categoryId) {
        throw new BadRequestException(
          `Category is required for ${params.transactionType} transactions`,
        );
      }
      const category = await this.categoriesRepository.findByIdAndUser(
        params.categoryId,
        userId,
        db,
      );
      if (!category || !category.isActive) {
        throw new NotFoundException("Category not found or inactive");
      }

      const expectedCategoryType =
        params.transactionType === TransactionType.INCOME
          ? CategoryType.INCOME
          : CategoryType.EXPENSE;

      if (category.type !== expectedCategoryType) {
        throw new BadRequestException(
          `${params.transactionType} transaction can only use ${expectedCategoryType} categories`,
        );
      }

      if (params.subcategoryId) {
        const sub = await this.categoriesRepository.findByIdAndUser(
          params.subcategoryId,
          userId,
          db,
        );
        if (!sub || !sub.isActive) {
          throw new NotFoundException("Subcategory not found or inactive");
        }
        if (sub.parentId !== category.id) {
          throw new BadRequestException("Subcategory does not belong to the selected category");
        }
        if (sub.type !== expectedCategoryType) {
          throw new BadRequestException(
            `Subcategory must be of type ${expectedCategoryType}`,
          );
        }
      }
    }

    if (params.transactionType === TransactionType.REFUND) {
      if (!params.parentTransactionId) {
        throw new BadRequestException("parentTransactionId is required for REFUND transactions");
      }
      const parent = await this.transactionsRepository.findByIdAndUser(
        params.parentTransactionId,
        userId,
        db,
      );
      if (!parent) {
        throw new NotFoundException("Original transaction for refund not found");
      }
      if (parent.status !== TransactionStatus.CONFIRMED) {
        throw new BadRequestException("Can only refund confirmed transactions");
      }
      if (parent.transactionType === TransactionType.REFUND) {
        throw new BadRequestException("Cannot refund a refund transaction");
      }
      const existingRefunded = await this.transactionsRepository.sumRefundsForParent(
        parent.id,
        userId,
        db,
      );
      const totalAfter = params.excludeTransactionId
        ? params.amount
        : addDecimal(existingRefunded, params.amount);
      if (totalAfter.gt(parent.amount)) {
        throw new BadRequestException("Total refund amount exceeds original transaction amount");
      }
    }
  }

  private async applyLedgerEntries(
    db: DbClient,
    tx: TransactionWithRelations,
    adjustmentDirection: "INFLOW" | "OUTFLOW",
  ): Promise<void> {
    const amount = toDecimal(tx.amount);

    if (tx.transactionType === TransactionType.TRANSFER) {
      if (!tx.destinationAccountId) {
        throw new BadRequestException("Transfer requires destinationAccountId");
      }

      const sourceMutation = await this.accountsRepository.applyBalanceMutation(
        tx.accountId,
        tx.userId,
        amount.negated(),
        db,
      );
      await this.transactionsRepository.createEntry(
        {
          transactionId: tx.id,
          userId: tx.userId,
          accountId: tx.accountId,
          entryType: LedgerEntryType.CREDIT,
          amount,
          balanceDelta: amount.negated(),
          balanceBefore: sourceMutation.balanceBefore,
          balanceAfter: sourceMutation.balanceAfter,
          description: tx.description ?? "Transfer outflow",
        },
        db,
      );

      const destMutation = await this.accountsRepository.applyBalanceMutation(
        tx.destinationAccountId,
        tx.userId,
        amount,
        db,
      );
      await this.transactionsRepository.createEntry(
        {
          transactionId: tx.id,
          userId: tx.userId,
          accountId: tx.destinationAccountId,
          entryType: LedgerEntryType.DEBIT,
          amount,
          balanceDelta: amount,
          balanceBefore: destMutation.balanceBefore,
          balanceAfter: destMutation.balanceAfter,
          description: tx.description ?? "Transfer inflow",
        },
        db,
      );
      return;
    }

    let isInflow: boolean;
    switch (tx.transactionType) {
      case TransactionType.INCOME:
      case TransactionType.DEBT_DISBURSEMENT:
      case TransactionType.RECEIVABLE_COLLECTION:
        isInflow = true;
        break;
      case TransactionType.EXPENSE:
      case TransactionType.DEBT_REPAYMENT:
      case TransactionType.RECEIVABLE_DISBURSEMENT:
        isInflow = false;
        break;
      case TransactionType.REFUND: {
        const parent = tx.parentTransactionId
          ? await this.transactionsRepository.findByIdAndUser(tx.parentTransactionId, tx.userId, db)
          : null;
        isInflow = parent ? parent.transactionType !== TransactionType.INCOME : true;
        break;
      }
      case TransactionType.ADJUSTMENT:
        isInflow = adjustmentDirection !== "OUTFLOW";
        break;
      default:
        isInflow = false;
    }

    const signedDelta = isInflow ? amount : amount.negated();
    const mutation = await this.accountsRepository.applyBalanceMutation(
      tx.accountId,
      tx.userId,
      signedDelta,
      db,
    );

    await this.transactionsRepository.createEntry(
      {
        transactionId: tx.id,
        userId: tx.userId,
        accountId: tx.accountId,
        entryType: isInflow ? LedgerEntryType.DEBIT : LedgerEntryType.CREDIT,
        amount,
        balanceDelta: signedDelta,
        balanceBefore: mutation.balanceBefore,
        balanceAfter: mutation.balanceAfter,
        description: tx.description,
      },
      db,
    );
  }

  private async reverseLedgerEntries(
    db: DbClient,
    tx: TransactionWithRelations,
  ): Promise<void> {
    for (const entry of tx.entries) {
      const reversalDelta = toDecimal(entry.balanceDelta).negated();
      await this.accountsRepository.applyBalanceMutation(
        entry.accountId,
        tx.userId,
        reversalDelta,
        db,
      );
    }
    await this.transactionsRepository.deleteEntriesByTransactionId(tx.id, db);
  }
}
