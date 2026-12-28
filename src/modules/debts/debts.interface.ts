import { DebtStatus, ReceivableStatus } from "../../../generated/prisma/enums";

export interface DebtPaymentDto {
  id: string;
  debtId: string;
  accountId: string;
  principalPaid: string;
  interestPaid: string;
  totalAmount: string;
  paymentDate: Date;
  notes: string | null;
  principalTransactionId: string | null;
  interestTransactionId: string | null;
  createdAt: Date;
}

export interface DebtDto {
  id: string;
  userId: string;
  creditorName: string;
  principalAmount: string;
  remainingAmount: string;
  interestRate: string;
  startDate: Date;
  dueDate: Date | null;
  accountId: string;
  description: string | null;
  status: DebtStatus;
  isOverdue: boolean;
  disbursementTransactionId: string | null;
  createdAt: Date;
  updatedAt: Date;
  account?: { id: string; name: string; accountType: string };
  payments?: DebtPaymentDto[];
}

export interface CreateDebtInput {
  creditorName: string;
  principalAmount: number | string;
  interestRate?: number | string;
  startDate?: Date | string;
  dueDate?: Date | string | null;
  accountId: string;
  description?: string | null;
  recordDisbursement?: boolean;
}

export interface UpdateDebtInput {
  creditorName?: string;
  interestRate?: number | string;
  dueDate?: Date | string | null;
  description?: string | null;
}

export interface RecordDebtRepaymentInput {
  accountId: string;
  principalPaid: number | string;
  interestPaid?: number | string;
  interestCategoryId?: string;
  paymentDate?: Date | string;
  notes?: string | null;
}

export interface ReceivableCollectionDto {
  id: string;
  receivableId: string;
  accountId: string;
  principalCollected: string;
  interestCollected: string;
  totalAmount: string;
  collectionDate: Date;
  notes: string | null;
  principalTransactionId: string | null;
  interestTransactionId: string | null;
  createdAt: Date;
}

export interface ReceivableDto {
  id: string;
  userId: string;
  debtorName: string;
  principalAmount: string;
  remainingAmount: string;
  startDate: Date;
  dueDate: Date | null;
  accountId: string;
  description: string | null;
  status: ReceivableStatus;
  isOverdue: boolean;
  disbursementTransactionId: string | null;
  createdAt: Date;
  updatedAt: Date;
  account?: { id: string; name: string; accountType: string };
  collections?: ReceivableCollectionDto[];
}

export interface CreateReceivableInput {
  debtorName: string;
  principalAmount: number | string;
  startDate?: Date | string;
  dueDate?: Date | string | null;
  accountId: string;
  description?: string | null;
  recordDisbursement?: boolean;
}

export interface UpdateReceivableInput {
  debtorName?: string;
  dueDate?: Date | string | null;
  description?: string | null;
}

export interface RecordReceivableCollectionInput {
  accountId: string;
  principalCollected: number | string;
  interestCollected?: number | string;
  interestCategoryId?: string;
  collectionDate?: Date | string;
  notes?: string | null;
}
