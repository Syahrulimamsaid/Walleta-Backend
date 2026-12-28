import { PrismaClient, RecurringRule } from "../../../generated/prisma/client";
import { RecurringFrequency } from "../../../generated/prisma/enums";
import { formatMoney } from "../../common/helpers/decimal.helper";
import { DbClient, Prisma } from "../../database/prisma";
import { RecurringRuleDto } from "./recurring.interface";

const RECURRING_INCLUDE = {
  account: { select: { id: true, name: true, accountType: true } },
  category: { select: { id: true, name: true, type: true } },
  subcategory: { select: { id: true, name: true, type: true } },
} as const;

type RecurringWithRelations = Prisma.RecurringRuleGetPayload<{
  include: typeof RECURRING_INCLUDE;
}>;

export function mapRecurringToDto(rule: RecurringWithRelations): RecurringRuleDto {
  return {
    id: rule.id,
    userId: rule.userId,
    transactionType: rule.transactionType,
    accountId: rule.accountId,
    categoryId: rule.categoryId,
    subcategoryId: rule.subcategoryId,
    amount: formatMoney(rule.amount),
    description: rule.description,
    frequency: rule.frequency,
    startDate: rule.startDate,
    endDate: rule.endDate,
    nextExecutionDate: rule.nextExecutionDate,
    isActive: rule.isActive,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
    account: rule.account,
    category: rule.category,
    subcategory: rule.subcategory,
  };
}

export class RecurringRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    data: Prisma.RecurringRuleUncheckedCreateInput,
    db: DbClient = this.prisma,
  ): Promise<RecurringWithRelations> {
    return db.recurringRule.create({ data, include: RECURRING_INCLUDE });
  }

  async findManyByUser(
    userId: string,
    filter: { isActive?: boolean; frequency?: RecurringFrequency } = {},
    db: DbClient = this.prisma,
  ): Promise<RecurringWithRelations[]> {
    return db.recurringRule.findMany({
      where: {
        userId,
        ...(filter.isActive !== undefined ? { isActive: filter.isActive } : {}),
        ...(filter.frequency ? { frequency: filter.frequency } : {}),
      },
      include: RECURRING_INCLUDE,
      orderBy: [{ nextExecutionDate: "asc" }, { createdAt: "desc" }],
    });
  }

  async findDueRules(
    asOf: Date,
    userId?: string,
    db: DbClient = this.prisma,
  ): Promise<RecurringRule[]> {
    return db.recurringRule.findMany({
      where: {
        isActive: true,
        nextExecutionDate: { lte: asOf },
        ...(userId ? { userId } : {}),
      },
      orderBy: { nextExecutionDate: "asc" },
    });
  }

  async findByIdAndUser(
    id: string,
    userId: string,
    db: DbClient = this.prisma,
  ): Promise<RecurringWithRelations | null> {
    return db.recurringRule.findFirst({
      where: { id, userId },
      include: RECURRING_INCLUDE,
    });
  }

  async updateById(
    id: string,
    data: Prisma.RecurringRuleUncheckedUpdateInput,
    db: DbClient = this.prisma,
  ): Promise<RecurringWithRelations> {
    return db.recurringRule.update({
      where: { id },
      data,
      include: RECURRING_INCLUDE,
    });
  }

  async deleteById(id: string, db: DbClient = this.prisma): Promise<void> {
    await db.recurringRule.delete({ where: { id } });
  }

  async findExecution(
    recurringRuleId: string,
    executionDate: Date,
    db: DbClient = this.prisma,
  ) {
    return db.recurringExecution.findUnique({
      where: {
        recurringRuleId_executionDate: {
          recurringRuleId,
          executionDate,
        },
      },
    });
  }

  async createExecution(
    data: Prisma.RecurringExecutionUncheckedCreateInput,
    db: DbClient = this.prisma,
  ) {
    return db.recurringExecution.create({ data });
  }

  async findExecutionsByRule(
    recurringRuleId: string,
    userId: string,
    db: DbClient = this.prisma,
  ) {
    return db.recurringExecution.findMany({
      where: { recurringRuleId, userId },
      orderBy: { executionDate: "desc" },
    });
  }
}
