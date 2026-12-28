import { z } from "zod";
import { DebtStatus, ReceivableStatus } from "../../../generated/prisma/enums";

const positiveDecimal = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
    message: "Amount must be greater than zero",
  });

const nonNegativeDecimal = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, {
    message: "Amount must be zero or greater",
  });

export const idParamSchema = z.object({
  id: z.string().uuid("Invalid ID"),
});

export const createDebtSchema = z.object({
  creditorName: z.string().trim().min(1, "Creditor name is required").max(150),
  principalAmount: positiveDecimal,
  interestRate: nonNegativeDecimal.optional(),
  startDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().nullable().optional(),
  accountId: z.string().uuid("Invalid account ID"),
  description: z.string().trim().max(255).nullable().optional(),
  recordDisbursement: z.boolean().optional(),
});

export const updateDebtSchema = z
  .object({
    creditorName: z.string().trim().min(1).max(150).optional(),
    interestRate: nonNegativeDecimal.optional(),
    dueDate: z.coerce.date().nullable().optional(),
    description: z.string().trim().max(255).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const recordDebtRepaymentSchema = z
  .object({
    accountId: z.string().uuid("Invalid account ID"),
    principalPaid: nonNegativeDecimal,
    interestPaid: nonNegativeDecimal.optional(),
    interestCategoryId: z.string().uuid().optional(),
    paymentDate: z.coerce.date().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((d) => Number(d.principalPaid) > 0 || Number(d.interestPaid ?? 0) > 0, {
    message: "Either principalPaid or interestPaid must be greater than zero",
  });

export const debtFilterQuerySchema = z.object({
  status: z.nativeEnum(DebtStatus).optional(),
  overdueOnly: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const createReceivableSchema = z.object({
  debtorName: z.string().trim().min(1, "Debtor name is required").max(150),
  principalAmount: positiveDecimal,
  startDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().nullable().optional(),
  accountId: z.string().uuid("Invalid account ID"),
  description: z.string().trim().max(255).nullable().optional(),
  recordDisbursement: z.boolean().optional(),
});

export const updateReceivableSchema = z
  .object({
    debtorName: z.string().trim().min(1).max(150).optional(),
    dueDate: z.coerce.date().nullable().optional(),
    description: z.string().trim().max(255).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const recordReceivableCollectionSchema = z
  .object({
    accountId: z.string().uuid("Invalid account ID"),
    principalCollected: nonNegativeDecimal,
    interestCollected: nonNegativeDecimal.optional(),
    interestCategoryId: z.string().uuid().optional(),
    collectionDate: z.coerce.date().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((d) => Number(d.principalCollected) > 0 || Number(d.interestCollected ?? 0) > 0, {
    message: "Either principalCollected or interestCollected must be greater than zero",
  });

export const receivableFilterQuerySchema = z.object({
  status: z.nativeEnum(ReceivableStatus).optional(),
  overdueOnly: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
