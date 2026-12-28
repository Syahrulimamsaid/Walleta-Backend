import { z } from "zod";
import { CategoryType, SubscriptionPlan, UserRole } from "../../../generated/prisma/enums";
import { RESERVED_CATEGORY_NAMES } from "../../common/constants/financial.constants";

export const adminUserIdParamSchema = z.object({
  id: z.string().uuid("Invalid user ID"),
});

export const adminMasterCatIdParamSchema = z.object({
  id: z.string().uuid("Invalid master category ID"),
});

export const adminListUsersQuerySchema = z.object({
  role: z.nativeEnum(UserRole).optional(),
  plan: z.nativeEnum(SubscriptionPlan).optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const adminUpdateUserSchema = z
  .object({
    role: z.nativeEnum(UserRole).optional(),
    plan: z.nativeEnum(SubscriptionPlan).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field (role, plan, isActive) must be provided",
  });

export const createMasterCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .refine((name) => !RESERVED_CATEGORY_NAMES.has(name.toUpperCase()), {
      message: "Category name cannot be a reserved account/payment type",
    }),
  type: z.nativeEnum(CategoryType),
  parentId: z.string().uuid().nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
});
