import {
  CandidateSource,
  CandidateStatus,
  TransactionType,
} from "../../../generated/prisma/enums";

export interface CandidateDto {
  id: string;
  userId: string;
  source: CandidateSource;
  externalId: string | null;
  detectedType: TransactionType | null;
  amount: string | null;
  transactionDate: Date | null;
  description: string | null;
  sender: string | null;
  subject: string | null;
  attachmentPath: string | null;
  rawData: unknown;
  status: CandidateStatus;
  allocatedTransactionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCandidateInput {
  source: CandidateSource;
  externalId?: string | null;
  detectedType?: TransactionType | null;
  amount?: number | string | null;
  transactionDate?: Date | string | null;
  description?: string | null;
  sender?: string | null;
  subject?: string | null;
  attachmentPath?: string | null;
  rawData: Record<string, unknown>;
}

export interface AllocateCandidateInput {
  transactionType: "INCOME" | "EXPENSE";
  accountId: string;
  categoryId: string;
  subcategoryId?: string | null;
  amount?: number | string;
  transactionDate?: Date | string;
  description?: string | null;
  notes?: string | null;
}

export interface CandidateFilterQuery {
  source?: CandidateSource;
  status?: CandidateStatus;
  page?: number;
  limit?: number;
}
