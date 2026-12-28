import {
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";
import {
  BadRequestException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import { formatMoney } from "../../common/helpers/decimal.helper";
import { parsePagination } from "../../common/helpers/pagination.helper";
import { PrismaClient } from "../../database/prisma";
import {
  mapTransactionToDto,
  TransactionsRepository,
} from "../transactions/transactions.repository";
import { TransactionsService } from "../transactions/transactions.service";
import { CreateRefundInput } from "./refunds.interface";
import { RefundsRepository } from "./refunds.repository";

export class RefundsService {
  constructor(
    private readonly refundsRepository: RefundsRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly transactionsService: TransactionsService,
    private readonly prisma: PrismaClient,
  ) {}

  async create(userId: string, input: CreateRefundInput) {
    const original = await this.transactionsRepository.findByIdAndUser(
      input.originalTransactionId,
      userId,
    );
    if (!original) {
      throw new NotFoundException("Original transaction not found");
    }
    if (original.status !== TransactionStatus.CONFIRMED) {
      throw new BadRequestException("Only confirmed transactions can be refunded");
    }
    if (original.transactionType === TransactionType.TRANSFER) {
      throw new BadRequestException(
        "Transfers cannot be refunded; create a reverse transfer instead",
      );
    }

    const targetAccountId = input.accountId ?? original.accountId;

    return this.transactionsService.create(userId, {
      accountId: targetAccountId,
      transactionType: TransactionType.REFUND,
      categoryId: original.categoryId,
      subcategoryId: original.subcategoryId,
      amount: input.amount,
      transactionDate: input.refundDate ?? new Date(),
      description: input.description ?? `Refund for: ${original.description ?? original.id}`,
      notes: input.notes ?? null,
      source: TransactionSource.MANUAL,
      status: TransactionStatus.CONFIRMED,
      parentTransactionId: original.id,
      referenceId: original.id,
    });
  }

  async findAll(
    userId: string,
    query: {
      originalTransactionId?: string;
      accountId?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total } = await this.refundsRepository.findMany(
      userId,
      {
        originalTransactionId: query.originalTransactionId,
        accountId: query.accountId,
      },
      { skip, limit },
    );

    return {
      items: items.map((item) => mapTransactionToDto(item)),
      total,
      page,
      limit,
    };
  }

  async findById(userId: string, id: string) {
    const refund = await this.refundsRepository.findByIdAndUser(id, userId);
    if (!refund) {
      throw new NotFoundException("Refund transaction not found");
    }
    return {
      ...mapTransactionToDto(refund),
      originalTransaction: refund.parentTransaction
        ? {
            ...refund.parentTransaction,
            amount: formatMoney(refund.parentTransaction.amount),
          }
        : null,
    };
  }

  async remove(userId: string, id: string): Promise<void> {
    const refund = await this.refundsRepository.findByIdAndUser(id, userId);
    if (!refund) {
      throw new NotFoundException("Refund transaction not found");
    }
    await this.prisma.$transaction((tx) =>
      this.transactionsService.deleteInTransaction(tx, userId, id),
    );
  }
}
