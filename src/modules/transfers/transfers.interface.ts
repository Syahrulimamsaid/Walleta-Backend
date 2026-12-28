export interface TransferDto {
  id: string;
  userId: string;
  sourceAccountId: string;
  destinationAccountId: string;
  amount: string;
  fee: string;
  transferDate: Date;
  description: string | null;
  transactionId: string;
  feeTransactionId: string | null;
  createdAt: Date;
  updatedAt: Date;
  sourceAccount?: { id: string; name: string; accountType: string };
  destinationAccount?: { id: string; name: string; accountType: string };
}

export interface CreateTransferInput {
  sourceAccountId: string;
  destinationAccountId: string;
  amount: number | string;
  fee?: number | string;
  feeCategoryId?: string;
  transferDate?: Date | string;
  description?: string | null;
}
