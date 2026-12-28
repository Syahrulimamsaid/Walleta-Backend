import { z } from "zod";
import { CandidateSource, CandidateStatus } from "../../../generated/prisma/enums";

const positiveDecimal = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
    message: "Amount must be greater than zero",
  });

export const candidateIdParamSchema = z.object({
  id: z.string().uuid("Invalid candidate ID"),
});

export const candidateFilterQuerySchema = z.object({
  source: z.nativeEnum(CandidateSource).optional(),
  status: z.nativeEnum(CandidateStatus).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const allocateCandidateSchema = z.object({
  transactionType: z.enum(["INCOME", "EXPENSE"]),
  accountId: z.string().uuid("Invalid account ID"),
  categoryId: z.string().uuid("Invalid category ID"),
  subcategoryId: z.string().uuid("Invalid subcategory ID").nullable().optional(),
  amount: positiveDecimal.optional(),
  transactionDate: z.coerce.date().optional(),
  description: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});
