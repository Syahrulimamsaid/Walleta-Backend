import { z } from "zod";
import { AccountType } from "../../../generated/prisma/enums";

const nonNegativeDecimalInput = z
  .union([z.number(), z.string().trim().min(1)])
  .refine((val) => !Number.isNaN(Number(val)) && Number(val) >= 0, {
    message: "Value must be a non-negative number",
  });

export const accountIdParamSchema = z.object({
  id: z.string().uuid("Invalid account ID"),
});

export const createAccountSchema = z
  .object({
    name: z.string().trim().min(1, "Account name is required").max(120),
    accountType: z.nativeEnum(AccountType),
    institutionName: z.string().trim().max(120).nullable().optional(),
    accountNumber: z.string().trim().max(50).nullable().optional(),
    initialBalance: nonNegativeDecimalInput.optional(),
    creditLimit: nonNegativeDecimalInput.nullable().optional(),
    outstandingBalance: nonNegativeDecimalInput.nullable().optional(),
    billingDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
    dueDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
    currency: z.string().trim().toUpperCase().min(3).max(10).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.accountType === AccountType.CREDIT_CARD) {
      if (data.creditLimit === undefined || data.creditLimit === null) {
        ctx.addIssue({
          code: "custom",
          path: ["creditLimit"],
          message: "Credit limit is required for CREDIT_CARD accounts",
        });
      }
      if (
        data.creditLimit !== undefined &&
        data.creditLimit !== null &&
        data.outstandingBalance !== undefined &&
        data.outstandingBalance !== null &&
        Number(data.outstandingBalance) > Number(data.creditLimit)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["outstandingBalance"],
          message: "Outstanding balance cannot exceed credit limit",
        });
      }
    }
  });

export const updateAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    institutionName: z.string().trim().max(120).nullable().optional(),
    accountNumber: z.string().trim().max(50).nullable().optional(),
    creditLimit: nonNegativeDecimalInput.nullable().optional(),
    billingDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
    dueDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
    currency: z.string().trim().toUpperCase().min(3).max(10).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const accountFilterQuerySchema = z.object({
  accountType: z.nativeEnum(AccountType).optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

export const accountTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(["PENDING", "CONFIRMED", "CANCELLED"]).optional(),
});
