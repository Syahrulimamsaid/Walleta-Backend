import { z } from "zod";

const positiveDecimalInput = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, {
    message: "Refund amount must be greater than zero",
  });

export const refundIdParamSchema = z.object({
  id: z.string().uuid("Invalid refund ID"),
});

export const createRefundSchema = z.object({
  originalTransactionId: z.string().uuid("Invalid original transaction ID"),
  accountId: z.string().uuid("Invalid account ID").optional(),
  amount: positiveDecimalInput,
  refundDate: z.coerce.date().optional(),
  description: z.string().trim().max(255).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const refundFilterQuerySchema = z.object({
  originalTransactionId: z.string().uuid().optional(),
  accountId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
