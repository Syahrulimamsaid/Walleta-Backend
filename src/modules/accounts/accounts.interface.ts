import { AccountType } from "../../../generated/prisma/enums";

export interface AccountDto {
  id: string;
  userId: string;
  name: string;
  accountType: AccountType;
  institutionName: string | null;
  accountNumberMasked: string | null;
  initialBalance: string;
  currentBalance: string;
  creditLimit: string | null;
  outstandingBalance: string | null;
  availableCreditLimit: string | null;
  billingDay: number | null;
  dueDay: number | null;
  currency: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAccountInput {
  name: string;
  accountType: AccountType;
  institutionName?: string | null;
  accountNumber?: string | null;
  initialBalance?: number | string;
  creditLimit?: number | string | null;
  outstandingBalance?: number | string | null;
  billingDay?: number | null;
  dueDay?: number | null;
  currency?: string;
}

export interface UpdateAccountInput {
  name?: string;
  institutionName?: string | null;
  accountNumber?: string | null;
  creditLimit?: number | string | null;
  billingDay?: number | null;
  dueDay?: number | null;
  currency?: string;
  isActive?: boolean;
}

export interface AccountFilterQuery {
  accountType?: AccountType;
  isActive?: boolean;
}

export interface AccountSummaryDto {
  totalAssets: string;
  totalLiabilities: string;
  netWorth: string;
  byType: Record<
    string,
    {
      count: number;
      totalBalance: string;
      totalOutstanding: string;
      totalCreditLimit: string;
      availableCreditLimit: string;
    }
  >;
  cashAndBankTotal: string;
  eWalletTotal: string;
  savingsTotal: string;
  investmentTotal: string;
  creditCardOutstandingTotal: string;
  creditCardLimitTotal: string;
  creditCardAvailableLimitTotal: string;
  loanOutstandingTotal: string;
}
