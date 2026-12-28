import { AccountType, TransactionType } from "../../../generated/prisma/enums";

export const ASSET_ACCOUNT_TYPES: ReadonlySet<AccountType> = new Set([
  AccountType.CASH,
  AccountType.BANK,
  AccountType.E_WALLET,
  AccountType.SAVINGS,
  AccountType.INVESTMENT,
  AccountType.RECEIVABLE,
]);

export const LIABILITY_ACCOUNT_TYPES: ReadonlySet<AccountType> = new Set([
  AccountType.CREDIT_CARD,
  AccountType.LOAN,
]);

export const CREDIT_ACCOUNT_TYPES: ReadonlySet<AccountType> = new Set([
  AccountType.CREDIT_CARD,
  AccountType.LOAN,
]);

export const RESERVED_CATEGORY_NAMES: ReadonlySet<string> = new Set([
  "CASH",
  "DEBIT",
  "CREDIT",
  "DEBT",
  "TRANSFER",
  "RECEIVABLE",
]);

export const REPORTABLE_INCOME_TYPES: ReadonlySet<TransactionType> = new Set([
  TransactionType.INCOME,
]);

export const REPORTABLE_EXPENSE_TYPES: ReadonlySet<TransactionType> = new Set([
  TransactionType.EXPENSE,
]);

export function isAssetAccountType(type: AccountType): boolean {
  return ASSET_ACCOUNT_TYPES.has(type);
}

export function isLiabilityAccountType(type: AccountType): boolean {
  return LIABILITY_ACCOUNT_TYPES.has(type);
}
