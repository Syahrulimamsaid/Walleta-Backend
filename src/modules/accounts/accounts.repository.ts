import { Account, PrismaClient } from "../../../generated/prisma/client";
import { AccountType, TransactionStatus } from "../../../generated/prisma/enums";
import { isLiabilityAccountType } from "../../common/constants/financial.constants";
import { BadRequestException } from "../../common/exceptions/app.exception";
import {
  addDecimal as addDec,
  formatMoney,
  maxDecimal,
  subDecimal as subDec,
  toDecimal,
  ZERO,
} from "../../common/helpers/decimal.helper";
import { decryptSensitive, maskAccountNumber } from "../../common/utils/crypto.util";
import { DbClient, Prisma } from "../../database/prisma";
import { AccountDto, AccountFilterQuery } from "./accounts.interface";

export function mapAccountToDto(account: Account): AccountDto {
  let maskedNumber: string | null = null;
  if (account.accountNumber) {
    try {
      maskedNumber = maskAccountNumber(decryptSensitive(account.accountNumber));
    } catch {
      maskedNumber = maskAccountNumber(account.accountNumber);
    }
  }

  let availableCreditLimit: string | null = null;
  if (account.accountType === AccountType.CREDIT_CARD && account.creditLimit !== null) {
    const remaining = subDec(account.creditLimit, account.outstandingBalance ?? ZERO);
    availableCreditLimit = formatMoney(maxDecimal(remaining, ZERO));
  }

  return {
    id: account.id,
    userId: account.userId,
    name: account.name,
    accountType: account.accountType,
    institutionName: account.institutionName,
    accountNumberMasked: maskedNumber,
    initialBalance: formatMoney(account.initialBalance),
    currentBalance: formatMoney(account.currentBalance),
    creditLimit: account.creditLimit !== null ? formatMoney(account.creditLimit) : null,
    outstandingBalance:
      account.outstandingBalance !== null ? formatMoney(account.outstandingBalance) : null,
    availableCreditLimit,
    billingDay: account.billingDay,
    dueDay: account.dueDay,
    currency: account.currency,
    isActive: account.isActive,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

export class AccountsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    data: Prisma.AccountUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<Account> {
    return db.account.create({ data });
  }

  async findManyByUser(
    userId: string,
    filter: AccountFilterQuery = {},
    db: DbClient = this.prisma,
  ): Promise<Account[]> {
    return db.account.findMany({
      where: {
        userId,
        ...(filter.accountType ? { accountType: filter.accountType } : {}),
        ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
      },
      orderBy: [{ accountType: "asc" }, { createdAt: "asc" }],
    });
  }

  async findByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<Account | null> {
    return db.account.findFirst({
      where: { id, userId },
    });
  }

  async updateById(
    id: string,
    data: Prisma.AccountUncheckedUpdateInput,
    db: DbClient = this.prisma,
  ): Promise<Account> {
    return db.account.update({
      where: { id },
      data,
    });
  }

  async countRelatedTransactions(
    accountId: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<number> {
    return db.transaction.count({
      where: {
        userId,
        OR: [{ accountId }, { destinationAccountId: accountId }],
      },
    });
  }

  async deleteById(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.account.delete({ where: { id } });
  }

  async findTransactionsByAccount(
    accountId: string,
    userId: string,
    options: { skip: number; limit: number; status?: TransactionStatus },
    db: DbClient = this.prisma,
  ) {
    const where: Prisma.TransactionWhereInput = {
      userId,
      OR: [{ accountId }, { destinationAccountId: accountId }],
      ...(options.status ? { status: options.status } : {}),
    };

    const [items, total] = await Promise.all([
      db.transaction.findMany({
        where,
        include: {
          account: { select: { id: true, name: true, accountType: true } },
          destinationAccount: { select: { id: true, name: true, accountType: true } },
          category: { select: { id: true, name: true, type: true } },
          subcategory: { select: { id: true, name: true, type: true } },
        },
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
        skip: options.skip,
        take: options.limit,
      }),
      db.transaction.count({ where }),
    ]);

    return { items, total };
  }

  /**
   * Atomically applies an inflow (+amount) or outflow (-amount) to an account.
   * For asset accounts: updates currentBalance.
   * For liability accounts (CREDIT_CARD, LOAN): updates outstandingBalance
   * (outflow increases liability, inflow reduces liability) while keeping
   * currentBalance isolated from cash/bank balances.
   */
  async applyBalanceMutation(
    accountId: string,
    userId: string,
    signedAssetDelta: Prisma.Decimal,
    db: DbClient,
  ): Promise<{
    account: Account;
    balanceBefore: Prisma.Decimal;
    balanceAfter: Prisma.Decimal;
  }> {
    const account = await db.account.findFirst({
      where: { id: accountId, userId },
    });

    if (!account) {
      throw new BadRequestException(`Account ${accountId} not found`);
    }

    if (isLiabilityAccountType(account.accountType)) {
      const before = toDecimal(account.outstandingBalance ?? ZERO);
      // Outflow (negative signedAssetDelta) increases outstanding debt; inflow reduces it
      const after = subDec(before, signedAssetDelta);

      if (
        account.accountType === AccountType.CREDIT_CARD &&
        account.creditLimit !== null &&
        after.gt(toDecimal(account.creditLimit))
      ) {
        throw new BadRequestException(
          `Credit limit exceeded on card "${account.name}". Available credit limit: ${formatMoney(
            maxDecimal(subDec(account.creditLimit, before), ZERO),
          )}`,
        );
      }

      const updated = await db.account.update({
        where: { id: account.id },
        data: { outstandingBalance: after },
      });

      return { account: updated, balanceBefore: before, balanceAfter: after };
    }

    const before = toDecimal(account.currentBalance);
    const after = addDec(before, signedAssetDelta);

    const updated = await db.account.update({
      where: { id: account.id },
      data: { currentBalance: after },
    });

    return { account: updated, balanceBefore: before, balanceAfter: after };
  }
}
