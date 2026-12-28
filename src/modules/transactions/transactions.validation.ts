import { z } from "zod";
import {
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";

const positiveDecimalInput = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, {
    message: "Amount must be greater than zero",
  });

export const transactionIdParamSchema = z.object({
  id: z.string().uuid("Invalid transaction ID"),
});

export const createTransactionSchema = z
  .object({
    accountId: z.string().uuid("Invalid account ID"),
    destinationAccountId: z.string().uuid("Invalid destination account ID").nullable().optional(),
    transactionType: z.nativeEnum(TransactionType),
    categoryId: z.string().uuid("Invalid category ID").nullable().optional(),
    subcategoryId: z.string().uuid("Invalid subcategory ID").nullable().optional(),
    amount: positiveDecimalInput,
    transactionDate: z.coerce.date().optional(),
    description: z.string().trim().max(255).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    source: z.nativeEnum(TransactionSource).optional(),
    status: z.enum([TransactionStatus.PENDING, TransactionStatus.CONFIRMED]).optional(),
    referenceId: z.string().trim().max(120).nullable().optional(),
    parentTransactionId: z.string().uuid().nullable().optional(),
    adjustmentDirection: z.enum(["INFLOW", "OUTFLOW"]).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.transactionType === TransactionType.TRANSFER) {
      if (!data.destinationAccountId) {
        ctx.addIssue({
          code: "custom",
          path: ["destinationAccountId"],
          message: "destinationAccountId is required for TRANSFER transactions",
        });
      }
      if (data.destinationAccountId && data.destinationAccountId === data.accountId) {
        ctx.addIssue({
          code: "custom",
          path: ["destinationAccountId"],
          message: "Source and destination accounts cannot be the same",
        });
      }
      if (data.categoryId || data.subcategoryId) {
        ctx.addIssue({
          code: "custom",
          path: ["categoryId"],
          message: "TRANSFER transactions cannot have income or expense categories",
        });
      }
    }

    if (
      (data.transactionType === TransactionType.INCOME ||
        data.transactionType === TransactionType.EXPENSE) &&
      !data.categoryId
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: `categoryId is required for ${data.transactionType} transactions`,
      });
    }

    if (data.subcategoryId && !data.categoryId) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "categoryId is required when subcategoryId is provided",
      });
    }

    if (data.transactionType === TransactionType.REFUND && !data.parentTransactionId) {
      ctx.addIssue({
        code: "custom",
        path: ["parentTransactionId"],
        message: "parentTransactionId is required for REFUND transactions",
      });
    }
  });

export const updateTransactionSchema = z
  .object({
    accountId: z.string().uuid("Invalid account ID").optional(),
    destinationAccountId: z.string().uuid("Invalid destination account ID").nullable().optional(),
    transactionType: z.nativeEnum(TransactionType).optional(),
    categoryId: z.string().uuid("Invalid category ID").nullable().optional(),
    subcategoryId: z.string().uuid("Invalid subcategory ID").nullable().optional(),
    amount: positiveDecimalInput.optional(),
    transactionDate: z.coerce.date().optional(),
    description: z.string().trim().max(255).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    status: z.nativeEnum(TransactionStatus).optional(),
    adjustmentDirection: z.enum(["INFLOW", "OUTFLOW"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const transactionFilterQuerySchema = z.object({
  transactionType: z.nativeEnum(TransactionType).optional(),
  categoryId: z.string().uuid().optional(),
  subcategoryId: z.string().uuid().optional(),
  accountId: z.string().uuid().optional(),
  status: z.nativeEnum(TransactionStatus).optional(),
  source: z.nativeEnum(TransactionSource).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(1970).max(2100).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sortBy: z.enum(["transactionDate", "amount", "createdAt"]).optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
});
