import { Category } from "../../../generated/prisma/client";
import { CategoryType } from "../../../generated/prisma/enums";
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import {
  CategoryDto,
  CategoryTreeNodeDto,
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./categories.interface";
import { CategoriesRepository } from "./categories.repository";

function mapCategoryDto(c: Category): CategoryDto {
  return {
    id: c.id,
    userId: c.userId,
    parentId: c.parentId,
    name: c.name,
    type: c.type,
    isSystem: c.isSystem,
    isActive: c.isActive,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export class CategoriesService {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async create(userId: string, input: CreateCategoryInput): Promise<CategoryDto> {
    const parentId = input.parentId ?? null;

    if (parentId) {
      await this.validateParentCategory(userId, parentId, input.type);
    }

    const duplicate = await this.categoriesRepository.findByNameAndParent(
      userId,
      input.name,
      input.type,
      parentId,
    );
    if (duplicate) {
      throw new ConflictException(`Category "${input.name}" already exists in this scope`);
    }

    const created = await this.categoriesRepository.create({
      userId,
      name: input.name,
      type: input.type,
      parentId,
      isSystem: false,
      isActive: true,
    });

    return mapCategoryDto(created);
  }

  async createSubcategory(
    userId: string,
    parentId: string,
    name: string,
  ): Promise<CategoryDto> {
    const parent = await this.categoriesRepository.findByIdAndUser(parentId, userId);
    if (!parent) {
      throw new NotFoundException("Parent category not found");
    }
    if (parent.parentId !== null) {
      throw new BadRequestException("Subcategories cannot have nested child subcategories");
    }

    return this.create(userId, {
      name,
      type: parent.type,
      parentId: parent.id,
    });
  }

  async findAll(
    userId: string,
    filter: { type?: CategoryType; includeInactive?: boolean } = {},
  ): Promise<CategoryDto[]> {
    const categories = await this.categoriesRepository.findManyByUser(userId, filter);
    return categories.map(mapCategoryDto);
  }

  async getTree(
    userId: string,
    filter: { type?: CategoryType; includeInactive?: boolean } = {},
  ): Promise<CategoryTreeNodeDto[]> {
    const all = await this.categoriesRepository.findManyByUser(userId, filter);
    const nodeMap = new Map<string, CategoryTreeNodeDto>();
    const roots: CategoryTreeNodeDto[] = [];

    for (const cat of all) {
      if (cat.parentId === null) {
        const node: CategoryTreeNodeDto = {
          ...mapCategoryDto(cat),
          subcategories: [],
        };
        nodeMap.set(cat.id, node);
        roots.push(node);
      }
    }

    for (const cat of all) {
      if (cat.parentId !== null) {
        const parentNode = nodeMap.get(cat.parentId);
        if (parentNode) {
          parentNode.subcategories.push(mapCategoryDto(cat));
        }
      }
    }

    return roots;
  }

  async findById(userId: string, categoryId: string): Promise<CategoryTreeNodeDto> {
    const cat = await this.categoriesRepository.findByIdAndUser(categoryId, userId);
    if (!cat) {
      throw new NotFoundException("Category not found");
    }
    const subcategories = await this.categoriesRepository.findSubcategories(cat.id, userId);
    return {
      ...mapCategoryDto(cat),
      subcategories: subcategories.map(mapCategoryDto),
    };
  }

  async getSubcategories(userId: string, parentId: string): Promise<CategoryDto[]> {
    const parent = await this.categoriesRepository.findByIdAndUser(parentId, userId);
    if (!parent) {
      throw new NotFoundException("Parent category not found");
    }
    const children = await this.categoriesRepository.findSubcategories(parentId, userId);
    return children.map(mapCategoryDto);
  }

  async update(
    userId: string,
    categoryId: string,
    input: UpdateCategoryInput,
  ): Promise<CategoryDto> {
    const existing = await this.categoriesRepository.findByIdAndUser(categoryId, userId);
    if (!existing) {
      throw new NotFoundException("Category not found");
    }

    if (input.parentId !== undefined && input.parentId !== null) {
      if (input.parentId === categoryId) {
        throw new BadRequestException("A category cannot be its own parent");
      }
      const children = await this.categoriesRepository.findSubcategories(categoryId, userId);
      if (children.length > 0) {
        throw new BadRequestException(
          "Cannot assign a parent to a category that already has subcategories",
        );
      }
      await this.validateParentCategory(userId, input.parentId, existing.type);
    }

    const nextParentId =
      input.parentId !== undefined ? input.parentId : existing.parentId;
    const nextName = input.name ?? existing.name;

    if (input.name !== undefined || input.parentId !== undefined) {
      const duplicate = await this.categoriesRepository.findByNameAndParent(
        userId,
        nextName,
        existing.type,
        nextParentId,
      );
      if (duplicate && duplicate.id !== categoryId) {
        throw new ConflictException(`Category "${nextName}" already exists in this scope`);
      }
    }

    const updated = await this.categoriesRepository.updateById(categoryId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });

    return mapCategoryDto(updated);
  }

  async updateSubcategory(
    userId: string,
    parentId: string,
    subId: string,
    input: UpdateCategoryInput,
  ): Promise<CategoryDto> {
    const sub = await this.categoriesRepository.findByIdAndUser(subId, userId);
    if (!sub || sub.parentId !== parentId) {
      throw new NotFoundException("Subcategory not found under the specified parent category");
    }
    return this.update(userId, subId, input);
  }

  async remove(
    userId: string,
    categoryId: string,
  ): Promise<{ softDeleted: boolean }> {
    const existing = await this.categoriesRepository.findByIdAndUser(categoryId, userId);
    if (!existing) {
      throw new NotFoundException("Category not found");
    }

    const usageCount = await this.categoriesRepository.countUsage(categoryId, userId);
    if (usageCount > 0) {
      await this.categoriesRepository.updateById(categoryId, {
        isActive: false,
        deletedAt: new Date(),
      });
      return { softDeleted: true };
    }

    await this.categoriesRepository.deleteHardById(categoryId);
    return { softDeleted: false };
  }

  async removeSubcategory(
    userId: string,
    parentId: string,
    subId: string,
  ): Promise<{ softDeleted: boolean }> {
    const sub = await this.categoriesRepository.findByIdAndUser(subId, userId);
    if (!sub || sub.parentId !== parentId) {
      throw new NotFoundException("Subcategory not found under the specified parent category");
    }
    return this.remove(userId, subId);
  }

  private async validateParentCategory(
    userId: string,
    parentId: string,
    childType: CategoryType,
  ): Promise<Category> {
    const parent = await this.categoriesRepository.findByIdAndUser(parentId, userId);
    if (!parent) {
      throw new NotFoundException("Parent category not found");
    }
    if (parent.parentId !== null) {
      throw new BadRequestException("Parent category cannot itself be a subcategory");
    }
    if (parent.type !== childType) {
      throw new BadRequestException(
        `Subcategory type (${childType}) must match parent category type (${parent.type})`,
      );
    }
    return parent;
  }
}
