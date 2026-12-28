import {
  CategoryType,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";
import {
  BadRequestException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import { toDecimal, ZERO } from "../../common/helpers/decimal.helper";
import { parsePagination } from "../../common/helpers/pagination.helper";
import { DbClient, PrismaClient } from "../../database/prisma";
import { TransactionsService } from "../transactions/transactions.service";
import { CreateTransferInput, TransferDto } from "./transfers.interface";
import { mapTransferToDto, TransfersRepository } from "./transfers.repository";

export class TransfersService {
  constructor(
    private readonly transfersRepository: TransfersRepository,
    private readonly transactionsService: TransactionsService,
    private readonly prisma: PrismaClient,
  ) {}

  async create(userId: string, input: CreateTransferInput): Promise<TransferDto> {
    if (input.sourceAccountId === input.destinationAccountId) {
      throw new BadRequestException("Cannot transfer to the same account");
    }

    const amount = toDecimal(input.amount);
    if (!amount.gt(0)) {
      throw new BadRequestException("Transfer amount must be greater than zero");
    }

    const fee = toDecimal(input.fee ?? 0);
    if (fee.lt(0)) {
      throw new BadRequestException("Transfer fee cannot be negative");
    }

    const transferDate = input.transferDate ? new Date(input.transferDate) : new Date();

    return this.prisma.$transaction(async (tx) => {
      const mainTx = await this.transactionsService.createInTransaction(tx, userId, {
        accountId: input.sourceAccountId,
        destinationAccountId: input.destinationAccountId,
        transactionType: TransactionType.TRANSFER,
        amount,
        transactionDate: transferDate,
        description: input.description ?? "Account Transfer",
        source: TransactionSource.MANUAL,
        status: TransactionStatus.CONFIRMED,
      });

      let feeTxId: string | null = null;
      if (fee.gt(ZERO)) {
        const feeCat = await this.resolveAdminFeeCategory(tx, userId, input.feeCategoryId);
        const feeTx = await this.transactionsService.createInTransaction(tx, userId, {
          accountId: input.sourceAccountId,
          transactionType: TransactionType.EXPENSE,
          categoryId: feeCat.categoryId,
          subcategoryId: feeCat.subcategoryId,
          amount: fee,
          transactionDate: transferDate,
          description: input.description
            ? `Transfer admin fee: ${input.description}`
            : "Transfer administration fee",
          referenceId: mainTx.id,
          source: TransactionSource.MANUAL,
          status: TransactionStatus.CONFIRMED,
        });
        feeTxId = feeTx.id;
      }

      const transfer = await this.transfersRepository.create(
        {
          userId,
          sourceAccountId: input.sourceAccountId,
          destinationAccountId: input.destinationAccountId,
          amount,
          fee,
          transferDate,
          description: input.description ?? null,
          transactionId: mainTx.id,
          feeTransactionId: feeTxId,
        },
        tx,
      );

      return mapTransferToDto(transfer);
    });
  }

  async findAll(
    userId: string,
    query: { accountId?: string; startDate?: Date; endDate?: Date; page?: number; limit?: number },
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total } = await this.transfersRepository.findMany(
      userId,
      {
        accountId: query.accountId,
        startDate: query.startDate,
        endDate: query.endDate,
      },
      { skip, limit },
    );

    return {
      items: items.map(mapTransferToDto),
      total,
      page,
      limit,
    };
  }

  async findById(userId: string, id: string): Promise<TransferDto> {
    const transfer = await this.transfersRepository.findByIdAndUser(id, userId);
    if (!transfer) {
      throw new NotFoundException("Transfer not found");
    }
    return mapTransferToDto(transfer);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await this.transfersRepository.findByIdAndUser(id, userId, tx);
      if (!existing) {
        throw new NotFoundException("Transfer not found");
      }

      await this.transfersRepository.deleteById(id, tx);

      if (existing.feeTransactionId) {
        await this.transactionsService.deleteInTransaction(
          tx,
          userId,
          existing.feeTransactionId,
        );
      }
      await this.transactionsService.deleteInTransaction(tx, userId, existing.transactionId);
    });
  }

  private async resolveAdminFeeCategory(
    db: DbClient,
    userId: string,
    providedCategoryId?: string,
  ): Promise<{ categoryId: string; subcategoryId: string | null }> {
    if (providedCategoryId) {
      const cat = await db.category.findFirst({
        where: { id: providedCategoryId, userId, deletedAt: null, isActive: true },
      });
      if (!cat || cat.type !== CategoryType.EXPENSE) {
        throw new BadRequestException("Invalid expense category for transfer fee");
      }
      if (cat.parentId) {
        return { categoryId: cat.parentId, subcategoryId: cat.id };
      }
      return { categoryId: cat.id, subcategoryId: null };
    }

    const adminSub = await db.category.findFirst({
      where: {
        userId,
        type: CategoryType.EXPENSE,
        name: { equals: "Administration Fee", mode: "insensitive" },
        parentId: { not: null },
        deletedAt: null,
        isActive: true,
      },
    });
    if (adminSub && adminSub.parentId) {
      return { categoryId: adminSub.parentId, subcategoryId: adminSub.id };
    }

    let billsParent = await db.category.findFirst({
      where: {
        userId,
        type: CategoryType.EXPENSE,
        parentId: null,
        name: { equals: "Bills", mode: "insensitive" },
        deletedAt: null,
        isActive: true,
      },
    });

    if (!billsParent) {
      billsParent = await db.category.create({
        data: {
          userId,
          name: "Bills",
          type: CategoryType.EXPENSE,
          isSystem: true,
          isActive: true,
        },
      });
    }

    const createdSub = await db.category.create({
      data: {
        userId,
        parentId: billsParent.id,
        name: "Administration Fee",
        type: CategoryType.EXPENSE,
        isSystem: true,
        isActive: true,
      },
    });

    return { categoryId: billsParent.id, subcategoryId: createdSub.id };
  }
}
