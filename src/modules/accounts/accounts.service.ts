import { AccountType, TransactionStatus } from "../../../generated/prisma/enums";
import {
  isAssetAccountType,
  isLiabilityAccountType,
} from "../../common/constants/financial.constants";
import {
  BadRequestException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import {
  addDecimal,
  formatMoney,
  maxDecimal,
  subDecimal,
  toDecimal,
  ZERO,
} from "../../common/helpers/decimal.helper";
import { parsePagination } from "../../common/helpers/pagination.helper";
import { encryptSensitive } from "../../common/utils/crypto.util";
import { Prisma } from "../../database/prisma";
import {
  AccountDto,
  AccountFilterQuery,
  AccountSummaryDto,
  CreateAccountInput,
  UpdateAccountInput,
} from "./accounts.interface";
import { AccountsRepository, mapAccountToDto } from "./accounts.repository";

export class AccountsService {
  constructor(private readonly accountsRepository: AccountsRepository) {}

  async create(userId: string, input: CreateAccountInput): Promise<AccountDto> {
    const isCreditCard = input.accountType === AccountType.CREDIT_CARD;
    const isLoan = input.accountType === AccountType.LOAN;
    const isLiability = isLiabilityAccountType(input.accountType);

    const initialBal = toDecimal(input.initialBalance ?? 0);
    const creditLimit = isCreditCard && input.creditLimit != null
      ? toDecimal(input.creditLimit)
      : null;

    let outstandingBalance: Prisma.Decimal | null = null;
    if (isCreditCard || isLoan) {
      outstandingBalance =
        input.outstandingBalance != null
          ? toDecimal(input.outstandingBalance)
          : initialBal;
    }

    const encryptedAccountNumber = input.accountNumber
      ? encryptSensitive(input.accountNumber)
      : null;

    const account = await this.accountsRepository.create({
      userId,
      name: input.name,
      accountType: input.accountType,
      institutionName: input.institutionName ?? null,
      accountNumber: encryptedAccountNumber,
      initialBalance: isLiability ? ZERO : initialBal,
      currentBalance: isLiability ? ZERO : initialBal,
      creditLimit,
      outstandingBalance,
      billingDay: isCreditCard ? (input.billingDay ?? null) : null,
      dueDay: isCreditCard || isLoan ? (input.dueDay ?? null) : null,
      currency: input.currency ?? "IDR",
    });

    return mapAccountToDto(account);
  }

  async findAll(userId: string, filter: AccountFilterQuery = {}): Promise<AccountDto[]> {
    const accounts = await this.accountsRepository.findManyByUser(userId, filter);
    return accounts.map(mapAccountToDto);
  }

  async findById(userId: string, accountId: string): Promise<AccountDto> {
    const account = await this.accountsRepository.findByIdAndUser(accountId, userId);
    if (!account) {
      throw new NotFoundException("Account not found");
    }
    return mapAccountToDto(account);
  }

  async update(
    userId: string,
    accountId: string,
    input: UpdateAccountInput,
  ): Promise<AccountDto> {
    const existing = await this.accountsRepository.findByIdAndUser(accountId, userId);
    if (!existing) {
      throw new NotFoundException("Account not found");
    }

    if (
      input.creditLimit !== undefined &&
      input.creditLimit !== null &&
      existing.accountType !== AccountType.CREDIT_CARD
    ) {
      throw new BadRequestException("Credit limit can only be set on CREDIT_CARD accounts");
    }

    if (
      existing.accountType === AccountType.CREDIT_CARD &&
      input.creditLimit !== undefined &&
      input.creditLimit !== null &&
      existing.outstandingBalance !== null &&
      toDecimal(input.creditLimit).lt(toDecimal(existing.outstandingBalance))
    ) {
      throw new BadRequestException(
        "New credit limit cannot be less than current outstanding balance",
      );
    }

    const encryptedNumber =
      input.accountNumber === undefined
        ? undefined
        : input.accountNumber === null
          ? null
          : encryptSensitive(input.accountNumber);

    const updated = await this.accountsRepository.updateById(accountId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.institutionName !== undefined
        ? { institutionName: input.institutionName }
        : {}),
      ...(encryptedNumber !== undefined ? { accountNumber: encryptedNumber } : {}),
      ...(input.creditLimit !== undefined
        ? { creditLimit: input.creditLimit !== null ? toDecimal(input.creditLimit) : null }
        : {}),
      ...(input.billingDay !== undefined ? { billingDay: input.billingDay } : {}),
      ...(input.dueDay !== undefined ? { dueDay: input.dueDay } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });

    return mapAccountToDto(updated);
  }

  async remove(userId: string, accountId: string): Promise<{ deleted: boolean; deactivated: boolean }> {
    const existing = await this.accountsRepository.findByIdAndUser(accountId, userId);
    if (!existing) {
      throw new NotFoundException("Account not found");
    }

    const txCount = await this.accountsRepository.countRelatedTransactions(accountId, userId);
    if (txCount > 0) {
      await this.accountsRepository.updateById(accountId, { isActive: false });
      return { deleted: false, deactivated: true };
    }

    await this.accountsRepository.deleteById(accountId);
    return { deleted: true, deactivated: false };
  }

  async getBalance(userId: string, accountId: string) {
    const account = await this.accountsRepository.findByIdAndUser(accountId, userId);
    if (!account) {
      throw new NotFoundException("Account not found");
    }

    const dto = mapAccountToDto(account);
    return {
      accountId: dto.id,
      name: dto.name,
      accountType: dto.accountType,
      currency: dto.currency,
      currentBalance: dto.currentBalance,
      outstandingBalance: dto.outstandingBalance,
      creditLimit: dto.creditLimit,
      availableCreditLimit: dto.availableCreditLimit,
      note: "Balances reflect confirmed transactions only; pending transactions are excluded.",
    };
  }

  async getTransactionHistory(
    userId: string,
    accountId: string,
    query: { page?: unknown; limit?: unknown; status?: TransactionStatus },
  ) {
    const account = await this.accountsRepository.findByIdAndUser(accountId, userId);
    if (!account) {
      throw new NotFoundException("Account not found");
    }

    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { items, total } = await this.accountsRepository.findTransactionsByAccount(
      accountId,
      userId,
      { skip, limit, status: query.status },
    );

    return {
      items: items.map((t) => ({
        ...t,
        amount: formatMoney(t.amount),
      })),
      total,
      page,
      limit,
    };
  }

  async getSummary(userId: string): Promise<AccountSummaryDto> {
    const accounts = await this.accountsRepository.findManyByUser(userId, { isActive: true });

    let totalAssets = ZERO;
    let totalLiabilities = ZERO;
    let cashAndBankTotal = ZERO;
    let eWalletTotal = ZERO;
    let savingsTotal = ZERO;
    let investmentTotal = ZERO;
    let creditCardOutstandingTotal = ZERO;
    let creditCardLimitTotal = ZERO;
    let creditCardAvailableLimitTotal = ZERO;
    let loanOutstandingTotal = ZERO;

    const byType: AccountSummaryDto["byType"] = {};

    for (const acc of accounts) {
      const bal = toDecimal(acc.currentBalance);
      const out = toDecimal(acc.outstandingBalance ?? ZERO);
      const limit = toDecimal(acc.creditLimit ?? ZERO);
      const avail =
        acc.accountType === AccountType.CREDIT_CARD && acc.creditLimit !== null
          ? maxDecimal(subDecimal(limit, out), ZERO)
          : ZERO;

      if (!byType[acc.accountType]) {
        byType[acc.accountType] = {
          count: 0,
          totalBalance: "0.00",
          totalOutstanding: "0.00",
          totalCreditLimit: "0.00",
          availableCreditLimit: "0.00",
        };
      }

      const bucket = byType[acc.accountType];
      bucket.count += 1;
      bucket.totalBalance = formatMoney(addDecimal(bucket.totalBalance, bal));
      bucket.totalOutstanding = formatMoney(addDecimal(bucket.totalOutstanding, out));
      bucket.totalCreditLimit = formatMoney(addDecimal(bucket.totalCreditLimit, limit));
      bucket.availableCreditLimit = formatMoney(addDecimal(bucket.availableCreditLimit, avail));

      if (isAssetAccountType(acc.accountType)) {
        totalAssets = addDecimal(totalAssets, bal);
      }
      if (isLiabilityAccountType(acc.accountType)) {
        totalLiabilities = addDecimal(totalLiabilities, out);
      }

      if (acc.accountType === AccountType.CASH || acc.accountType === AccountType.BANK) {
        cashAndBankTotal = addDecimal(cashAndBankTotal, bal);
      } else if (acc.accountType === AccountType.E_WALLET) {
        eWalletTotal = addDecimal(eWalletTotal, bal);
      } else if (acc.accountType === AccountType.SAVINGS) {
        savingsTotal = addDecimal(savingsTotal, bal);
      } else if (acc.accountType === AccountType.INVESTMENT) {
        investmentTotal = addDecimal(investmentTotal, bal);
      } else if (acc.accountType === AccountType.CREDIT_CARD) {
        creditCardOutstandingTotal = addDecimal(creditCardOutstandingTotal, out);
        creditCardLimitTotal = addDecimal(creditCardLimitTotal, limit);
        creditCardAvailableLimitTotal = addDecimal(creditCardAvailableLimitTotal, avail);
      } else if (acc.accountType === AccountType.LOAN) {
        loanOutstandingTotal = addDecimal(loanOutstandingTotal, out);
      }
    }

    return {
      totalAssets: formatMoney(totalAssets),
      totalLiabilities: formatMoney(totalLiabilities),
      netWorth: formatMoney(subDecimal(totalAssets, totalLiabilities)),
      byType,
      cashAndBankTotal: formatMoney(cashAndBankTotal),
      eWalletTotal: formatMoney(eWalletTotal),
      savingsTotal: formatMoney(savingsTotal),
      investmentTotal: formatMoney(investmentTotal),
      creditCardOutstandingTotal: formatMoney(creditCardOutstandingTotal),
      creditCardLimitTotal: formatMoney(creditCardLimitTotal),
      creditCardAvailableLimitTotal: formatMoney(creditCardAvailableLimitTotal),
      loanOutstandingTotal: formatMoney(loanOutstandingTotal),
    };
  }

  async getTotalAssets(userId: string) {
    const summary = await this.getSummary(userId);
    return {
      totalAssets: summary.totalAssets,
      breakdown: {
        cashAndBank: summary.cashAndBankTotal,
        eWallet: summary.eWalletTotal,
        savings: summary.savingsTotal,
        investment: summary.investmentTotal,
        receivableAccounts: summary.byType[AccountType.RECEIVABLE]?.totalBalance ?? "0.00",
      },
    };
  }

  async getTotalLiabilities(userId: string) {
    const summary = await this.getSummary(userId);
    return {
      totalLiabilities: summary.totalLiabilities,
      breakdown: {
        creditCards: summary.creditCardOutstandingTotal,
        loans: summary.loanOutstandingTotal,
      },
    };
  }

  async getAvailableCreditLimit(userId: string, accountId?: string) {
    if (accountId) {
      const acc = await this.accountsRepository.findByIdAndUser(accountId, userId);
      if (!acc) {
        throw new NotFoundException("Account not found");
      }
      if (acc.accountType !== AccountType.CREDIT_CARD) {
        throw new BadRequestException("Account is not a CREDIT_CARD");
      }
      const dto = mapAccountToDto(acc);
      return {
        accountId: dto.id,
        name: dto.name,
        creditLimit: dto.creditLimit ?? "0.00",
        outstandingBalance: dto.outstandingBalance ?? "0.00",
        availableCreditLimit: dto.availableCreditLimit ?? "0.00",
      };
    }

    const cards = await this.accountsRepository.findManyByUser(userId, {
      accountType: AccountType.CREDIT_CARD,
      isActive: true,
    });

    let totalLimit = ZERO;
    let totalOutstanding = ZERO;
    let totalAvailable = ZERO;

    const cardItems = cards.map((card) => {
      const dto = mapAccountToDto(card);
      totalLimit = addDecimal(totalLimit, dto.creditLimit ?? 0);
      totalOutstanding = addDecimal(totalOutstanding, dto.outstandingBalance ?? 0);
      totalAvailable = addDecimal(totalAvailable, dto.availableCreditLimit ?? 0);
      return {
        accountId: dto.id,
        name: dto.name,
        institutionName: dto.institutionName,
        creditLimit: dto.creditLimit ?? "0.00",
        outstandingBalance: dto.outstandingBalance ?? "0.00",
        availableCreditLimit: dto.availableCreditLimit ?? "0.00",
        billingDay: dto.billingDay,
        dueDay: dto.dueDay,
      };
    });

    return {
      totalCreditLimit: formatMoney(totalLimit),
      totalOutstandingBalance: formatMoney(totalOutstanding),
      totalAvailableCreditLimit: formatMoney(totalAvailable),
      cards: cardItems,
    };
  }
}
