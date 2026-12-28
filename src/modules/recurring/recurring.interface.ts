import {
  RecurringExecutionStatus,
  RecurringFrequency,
  TransactionType,
} from "../../../generated/prisma/enums";

export interface RecurringRuleDto {
  id: string;
  userId: string;
  transactionType: TransactionType;
  accountId: string;
  categoryId: string | null;
  subcategoryId: string | null;
  amount: string;
  description: string | null;
  frequency: RecurringFrequency;
  startDate: Date;
  endDate: Date | null;
  nextExecutionDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  account?: { id: string; name: string; accountType: string };
  category?: { id: string; name: string; type: string } | null;
  subcategory?: { id: string; name: string; type: string } | null;
}

export interface RecurringExecutionDto {
  id: string;
  recurringRuleId: string;
  transactionId: string | null;
  executionDate: Date;
  status: RecurringExecutionStatus;
  errorMessage: string | null;
  createdAt: Date;
}

export interface CreateRecurringRuleInput {
  transactionType: "INCOME" | "EXPENSE";
  accountId: string;
  categoryId: string;
  subcategoryId?: string | null;
  amount: number | string;
  description?: string | null;
  frequency: RecurringFrequency;
  startDate: Date | string;
  endDate?: Date | string | null;
}

export interface UpdateRecurringRuleInput {
  accountId?: string;
  categoryId?: string;
  subcategoryId?: string | null;
  amount?: number | string;
  description?: string | null;
  frequency?: RecurringFrequency;
  endDate?: Date | string | null;
  nextExecutionDate?: Date | string;
}
