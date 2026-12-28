import {
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";
import { DecimalValue } from "../../common/helpers/decimal.helper";

export interface TransactionEntryDto {
  id: string;
  accountId: string;
  entryType: "DEBIT" | "CREDIT";
  amount: string;
  balanceDelta: string;
  balanceBefore: string;
  balanceAfter: string;
  description: string | null;
  createdAt: Date;
}

export interface TransactionDto {
  id: string;
  userId: string;
  accountId: string;
  destinationAccountId: string | null;
  transactionType: TransactionType;
  categoryId: string | null;
  subcategoryId: string | null;
  amount: string;
  transactionDate: Date;
  description: string | null;
  notes: string | null;
  source: TransactionSource;
  status: TransactionStatus;
  referenceId: string | null;
  parentTransactionId: string | null;
  createdAt: Date;
  updatedAt: Date;
  account?: { id: string; name: string; accountType: string };
  destinationAccount?: { id: string; name: string; accountType: string } | null;
  category?: { id: string; name: string; type: string } | null;
  subcategory?: { id: string; name: string; type: string } | null;
  entries?: TransactionEntryDto[];
}

export interface CreateTransactionInput {
  accountId: string;
  destinationAccountId?: string | null;
  transactionType: TransactionType;
  categoryId?: string | null;
  subcategoryId?: string | null;
  amount: DecimalValue;
  transactionDate?: Date | string;
  description?: string | null;
  notes?: string | null;
  source?: TransactionSource;
  status?: TransactionStatus;
  referenceId?: string | null;
  parentTransactionId?: string | null;
  adjustmentDirection?: "INFLOW" | "OUTFLOW";
  recurringRuleId?: string | null;
  recurringExecutionDate?: Date | null;
}

export interface UpdateTransactionInput {
  accountId?: string;
  destinationAccountId?: string | null;
  transactionType?: TransactionType;
  categoryId?: string | null;
  subcategoryId?: string | null;
  amount?: number | string;
  transactionDate?: Date | string;
  description?: string | null;
  notes?: string | null;
  status?: TransactionStatus;
  adjustmentDirection?: "INFLOW" | "OUTFLOW";
}

export interface TransactionFilterQuery {
  transactionType?: TransactionType;
  categoryId?: string;
  subcategoryId?: string;
  accountId?: string;
  status?: TransactionStatus;
  source?: TransactionSource;
  startDate?: Date;
  endDate?: Date;
  month?: number;
  year?: number;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: "transactionDate" | "amount" | "createdAt";
  sortOrder?: "asc" | "desc";
}
