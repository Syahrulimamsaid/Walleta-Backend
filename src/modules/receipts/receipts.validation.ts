import { z } from "zod";

const positiveDecimal = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
    message: "Total amount must be greater than zero",
  });

export const receiptIdParamSchema = z.object({
  id: z.string().uuid("Invalid receipt ID"),
});

export const uploadReceiptBodySchema = z.object({
  merchantName: z.string().trim().max(150).optional(),
  totalAmount: positiveDecimal.optional(),
  receiptDate: z.coerce.date().optional(),
  description: z.string().trim().max(255).optional(),
  externalId: z.string().trim().max(180).optional(),
});
