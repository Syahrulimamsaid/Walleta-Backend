import { PrismaClient } from "../../../generated/prisma/client";
import { CategoryType, SubscriptionPlan, UserRole } from "../../../generated/prisma/enums";
import { DbClient, Prisma } from "../../database/prisma";

const ADMIN_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  plan: true,
  defaultCurrency: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class AdminRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getSaasOverview(db: DbClient = this.prisma) {
    const [totalUsers, activeUsers, adminCount, freeCount, proCount, enterpriseCount, totalAccounts, totalTransactions] =
      await Promise.all([
        db.user.count(),
        db.user.count({ where: { isActive: true } }),
        db.user.count({ where: { role: UserRole.ADMIN } }),
        db.user.count({ where: { plan: SubscriptionPlan.FREE } }),
        db.user.count({ where: { plan: SubscriptionPlan.PRO } }),
        db.user.count({ where: { plan: SubscriptionPlan.ENTERPRISE } }),
        db.account.count(),
        db.transaction.count(),
      ]);

    return {
      totalUsers,
      activeUsers,
      adminCount,
      usersByPlan: {
        FREE: freeCount,
        PRO: proCount,
        ENTERPRISE: enterpriseCount,
      },
      totalAccounts,
      totalTransactions,
    };
  }

  async findUsers(
    filter: { role?: UserRole; plan?: SubscriptionPlan; isActive?: boolean },
    pagination: { skip: number; limit: number },
    db: DbClient = this.prisma,
  ) {
    const where: Prisma.UserWhereInput = {
      ...(filter.role ? { role: filter.role } : {}),
      ...(filter.plan ? { plan: filter.plan } : {}),
      ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
    };

    const [items, total] = await Promise.all([
      db.user.findMany({
        where,
        select: ADMIN_USER_SELECT,
        orderBy: { createdAt: "desc" },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      db.user.count({ where }),
    ]);

    return { items, total };
  }

  async findUserById(id: string, db: DbClient = this.prisma) {
    return db.user.findUnique({
      where: { id },
      select: ADMIN_USER_SELECT,
    });
  }

  async updateUser(
    id: string,
    data: { role?: UserRole; plan?: SubscriptionPlan; isActive?: boolean },
    db: DbClient = this.prisma,
  ) {
    return db.user.update({
      where: { id },
      data,
      select: ADMIN_USER_SELECT,
    });
  }

  async findMasterCategories(db: DbClient = this.prisma) {
    return db.masterCategory.findMany({
      where: { isActive: true },
      orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    });
  }

  async createMasterCategory(
    data: {
      name: string;
      type: CategoryType;
      parentId?: string | null;
      sortOrder?: number;
    },
    db: DbClient = this.prisma,
  ) {
    return db.masterCategory.create({
      data: {
        name: data.name,
        type: data.type,
        parentId: data.parentId ?? null,
        sortOrder: data.sortOrder ?? 0,
        isActive: true,
      },
    });
  }

  async findMasterCategoryById(id: string, db: DbClient = this.prisma) {
    return db.masterCategory.findUnique({ where: { id } });
  }

  async deleteMasterCategory(id: string, db: DbClient = this.prisma) {
    await db.masterCategory.delete({ where: { id } });
  }
}
