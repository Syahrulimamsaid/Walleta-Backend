import { TransactionType } from "../../../generated/prisma/enums";

export interface VoiceTranscriptInput {
  transcript: string;
  language?: string;
  externalId?: string;
  detectedType?: TransactionType;
  amount?: number | string;
  transactionDate?: Date | string;
  description?: string;
}

export interface VoiceExtractionInput {
  transcript?: string;
  language?: string;
  externalId?: string;
  detectedType: "INCOME" | "EXPENSE";
  amount: number | string;
  transactionDate?: Date | string;
  description: string;
  rawExtraction?: Record<string, unknown>;
}
