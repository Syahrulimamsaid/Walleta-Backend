import { CategoryType } from "../../../generated/prisma/enums";

export interface CategoryDto {
  id: string;
  userId: string;
  parentId: string | null;
  name: string;
  type: CategoryType;
  isSystem: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryTreeNodeDto extends CategoryDto {
  subcategories: CategoryDto[];
}

export interface CreateCategoryInput {
  name: string;
  type: CategoryType;
  parentId?: string | null;
}

export interface UpdateCategoryInput {
  name?: string;
  parentId?: string | null;
  isActive?: boolean;
}
