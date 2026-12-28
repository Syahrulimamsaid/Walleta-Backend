import { Category, PrismaClient } from "../../../generated/prisma/client";
import { CategoryType } from "../../../generated/prisma/enums";
import { DbClient, Prisma } from "../../database/prisma";

export class CategoriesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    data: Prisma.CategoryUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<Category> {
    return db.category.create({ data });
  }

  async findManyByUser(
    userId: string,
    filter: { type?: CategoryType; includeInactive?: boolean } = {},
    db: DbClient = this.prisma,
  ): Promise<Category[]> {
    return db.category.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(filter.type ? { type: filter.type } : {}),
        ...(filter.includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ type: "asc" }, { parentId: "asc" }, { name: "asc" }],
    });
  }

  async findByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<Category | null> {
    return db.category.findFirst({
      where: { id, userId, deletedAt: null },
    });
  }

  async findByNameAndParent(
    userId: string,
    name: string,
    type: CategoryType,
    parentId: string | null,
    db: DbClient = this.prisma,
  ): Promise<Category | null> {
    return db.category.findFirst({
      where: {
        userId,
        type,
        parentId,
        deletedAt: null,
        name: { equals: name, mode: "insensitive" },
      },
    });
  }

  async findSubcategories(
    parentId: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<Category[]> {
    return db.category.findMany({
      where: {
        parentId,
        userId,
        deletedAt: null,
      },
      orderBy: { name: "asc" },
    });
  }

  async updateById(
    id: string,
    data: Prisma.CategoryUncheckedUpdateInput,
    db: DbClient = this.prisma,
  ): Promise<Category> {
    return db.category.update({
      where: { id },
      data,
    });
  }

  async countUsage(
    categoryId: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<number> {
    const [txCount, recurringCount, childCount] = await Promise.all([
      db.transaction.count({
        where: {
          userId,
          OR: [{ categoryId }, { subcategoryId: categoryId }],
        },
      }),
      db.recurringRule.count({
        where: {
          userId,
          OR: [{ categoryId }, { subcategoryId: categoryId }],
        },
      }),
      db.category.count({
        where: { parentId: categoryId, userId, deletedAt: null },
      }),
    ]);

    return txCount + recurringCount + childCount;
  }

  async deleteHardById(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.category.delete({ where: { id } });
  }
}
