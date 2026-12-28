import { z } from "zod";
import { TransactionType } from "../../../generated/prisma/enums";
import { allocateCandidateSchema } from "../candidates/candidates.validation";

const positiveDecimal = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
    message: "Amount must be greater than zero",
  });

export const voiceCandidateIdParamSchema = z.object({
  candidateId: z.string().uuid("Invalid candidate ID"),
});

export const voiceTranscriptSchema = z.object({
  transcript: z.string().trim().min(1, "Transcript text is required").max(4000),
  language: z.string().trim().max(20).optional(),
  externalId: z.string().trim().max(180).optional(),
  detectedType: z.nativeEnum(TransactionType).optional(),
  amount: positiveDecimal.optional(),
  transactionDate: z.coerce.date().optional(),
  description: z.string().trim().max(255).optional(),
});

export const voiceExtractionSchema = z.object({
  transcript: z.string().trim().max(4000).optional(),
  language: z.string().trim().max(20).optional(),
  externalId: z.string().trim().max(180).optional(),
  detectedType: z.enum(["INCOME", "EXPENSE"]),
  amount: positiveDecimal,
  transactionDate: z.coerce.date().optional(),
  description: z.string().trim().min(1).max(255),
  rawExtraction: z.record(z.string(), z.unknown()).optional(),
});

export const voiceConfirmSchema = allocateCandidateSchema;
