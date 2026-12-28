import { z } from "zod";
import { RecurringFrequency } from "../../../generated/prisma/enums";

const positiveDecimal = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
    message: "Amount must be greater than zero",
  });

export const recurringIdParamSchema = z.object({
  id: z.string().uuid("Invalid recurring rule ID"),
});

export const createRecurringSchema = z
  .object({
    transactionType: z.enum(["INCOME", "EXPENSE"]),
    accountId: z.string().uuid("Invalid account ID"),
    categoryId: z.string().uuid("Invalid category ID"),
    subcategoryId: z.string().uuid("Invalid subcategory ID").nullable().optional(),
    amount: positiveDecimal,
    description: z.string().trim().max(255).nullable().optional(),
    frequency: z.nativeEnum(RecurringFrequency),
    startDate: z.coerce.date(),
    endDate: z.coerce.date().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "endDate must be on or after startDate",
      });
    }
  });

export const updateRecurringSchema = z
  .object({
    accountId: z.string().uuid().optional(),
    categoryId: z.string().uuid().optional(),
    subcategoryId: z.string().uuid().nullable().optional(),
    amount: positiveDecimal.optional(),
    description: z.string().trim().max(255).nullable().optional(),
    frequency: z.nativeEnum(RecurringFrequency).optional(),
    endDate: z.coerce.date().nullable().optional(),
    nextExecutionDate: z.coerce.date().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const executeRecurringBodySchema = z.object({
  executionDate: z.coerce.date().optional(),
});

export const recurringFilterQuerySchema = z.object({
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  frequency: z.nativeEnum(RecurringFrequency).optional(),
});
