import { z } from "zod";
import { CategoryType } from "../../../generated/prisma/enums";
import { RESERVED_CATEGORY_NAMES } from "../../common/constants/financial.constants";

const categoryNameSchema = z
  .string()
  .trim()
  .min(1, "Category name is required")
  .max(100)
  .refine((name) => !RESERVED_CATEGORY_NAMES.has(name.toUpperCase()), {
    message:
      "Category name cannot be a reserved account or payment type (CASH, DEBIT, CREDIT, DEBT, TRANSFER, RECEIVABLE)",
  });

export const categoryIdParamSchema = z.object({
  id: z.string().uuid("Invalid category ID"),
});

export const subcategoryParamsSchema = z.object({
  id: z.string().uuid("Invalid parent category ID"),
  subId: z.string().uuid("Invalid subcategory ID"),
});

export const createCategorySchema = z.object({
  name: categoryNameSchema,
  type: z.nativeEnum(CategoryType),
  parentId: z.string().uuid("Invalid parent category ID").nullable().optional(),
});

export const createSubcategorySchema = z.object({
  name: categoryNameSchema,
});

export const updateCategorySchema = z
  .object({
    name: categoryNameSchema.optional(),
    parentId: z.string().uuid("Invalid parent category ID").nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const categoryFilterQuerySchema = z.object({
  type: z.nativeEnum(CategoryType).optional(),
  includeInactive: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});
