export interface CreateRefundInput {
  originalTransactionId: string;
  accountId?: string;
  amount: number | string;
  refundDate?: Date | string;
  description?: string | null;
  notes?: string | null;
}
