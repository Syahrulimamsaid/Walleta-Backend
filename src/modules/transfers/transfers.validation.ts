import { z } from "zod";

const positiveDecimalInput = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, {
    message: "Amount must be greater than zero",
  });

const nonNegativeDecimalInput = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((val) => !Number.isNaN(Number(val)) && Number(val) >= 0, {
    message: "Fee must be zero or greater",
  });

export const transferIdParamSchema = z.object({
  id: z.string().uuid("Invalid transfer ID"),
});

export const createTransferSchema = z
  .object({
    sourceAccountId: z.string().uuid("Invalid source account ID"),
    destinationAccountId: z.string().uuid("Invalid destination account ID"),
    amount: positiveDecimalInput,
    fee: nonNegativeDecimalInput.optional(),
    feeCategoryId: z.string().uuid("Invalid fee category ID").optional(),
    transferDate: z.coerce.date().optional(),
    description: z.string().trim().max(255).nullable().optional(),
  })
  .refine((data) => data.sourceAccountId !== data.destinationAccountId, {
    message: "Cannot transfer to the same account",
    path: ["destinationAccountId"],
  });

export const transferFilterQuerySchema = z.object({
  accountId: z.string().uuid().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
