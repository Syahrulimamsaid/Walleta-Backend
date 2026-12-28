import {
  CategoryType,
  RecurringExecutionStatus,
  RecurringFrequency,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "../../../generated/prisma/enums";
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "../../common/exceptions/app.exception";
import { toDecimal } from "../../common/helpers/decimal.helper";
import {
  computeNextRecurringDate,
  normalizeDateToDayStart,
} from "../../common/utils/date.util";
import { logger } from "../../config/logger";
import { PrismaClient } from "../../database/prisma";
import { AccountsRepository } from "../accounts/accounts.repository";
import { CategoriesRepository } from "../categories/categories.repository";
import { TransactionsService } from "../transactions/transactions.service";
import {
  CreateRecurringRuleInput,
  RecurringRuleDto,
  UpdateRecurringRuleInput,
} from "./recurring.interface";
import { mapRecurringToDto, RecurringRepository } from "./recurring.repository";

export class RecurringService {
  constructor(
    private readonly recurringRepository: RecurringRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly transactionsService: TransactionsService,
    private readonly prisma: PrismaClient,
  ) {}

  async create(
    userId: string,
    input: CreateRecurringRuleInput,
  ): Promise<RecurringRuleDto> {
    const account = await this.accountsRepository.findByIdAndUser(input.accountId, userId);
    if (!account || !account.isActive) {
      throw new NotFoundException("Account not found or inactive");
    }

    await this.validateCategory(
      userId,
      input.transactionType,
      input.categoryId,
      input.subcategoryId ?? null,
    );

    const startDate = normalizeDateToDayStart(new Date(input.startDate));
    const endDate = input.endDate ? normalizeDateToDayStart(new Date(input.endDate)) : null;

    const rule = await this.recurringRepository.create({
      userId,
      transactionType: input.transactionType,
      accountId: input.accountId,
      categoryId: input.categoryId,
      subcategoryId: input.subcategoryId ?? null,
      amount: toDecimal(input.amount),
      description: input.description ?? null,
      frequency: input.frequency,
      startDate,
      endDate,
      nextExecutionDate: startDate,
      isActive: true,
    });

    return mapRecurringToDto(rule);
  }

  async findAll(
    userId: string,
    filter: { isActive?: boolean; frequency?: RecurringFrequency } = {},
  ): Promise<RecurringRuleDto[]> {
    const rules = await this.recurringRepository.findManyByUser(userId, filter);
    return rules.map(mapRecurringToDto);
  }

  async findById(userId: string, id: string): Promise<RecurringRuleDto> {
    const rule = await this.recurringRepository.findByIdAndUser(id, userId);
    if (!rule) {
      throw new NotFoundException("Recurring rule not found");
    }
    return mapRecurringToDto(rule);
  }

  async update(
    userId: string,
    id: string,
    input: UpdateRecurringRuleInput,
  ): Promise<RecurringRuleDto> {
    const existing = await this.recurringRepository.findByIdAndUser(id, userId);
    if (!existing) {
      throw new NotFoundException("Recurring rule not found");
    }

    if (input.accountId) {
      const account = await this.accountsRepository.findByIdAndUser(input.accountId, userId);
      if (!account || !account.isActive) {
        throw new NotFoundException("Account not found or inactive");
      }
    }

    if (input.categoryId || input.subcategoryId !== undefined) {
      const nextCatId = input.categoryId ?? existing.categoryId;
      const nextSubId =
        input.subcategoryId !== undefined ? input.subcategoryId : existing.subcategoryId;
      if (nextCatId) {
        await this.validateCategory(
          userId,
          existing.transactionType as "INCOME" | "EXPENSE",
          nextCatId,
          nextSubId ?? null,
        );
      }
    }

    const updated = await this.recurringRepository.updateById(id, {
      ...(input.accountId !== undefined ? { accountId: input.accountId } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.subcategoryId !== undefined ? { subcategoryId: input.subcategoryId } : {}),
      ...(input.amount !== undefined ? { amount: toDecimal(input.amount) } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.frequency !== undefined ? { frequency: input.frequency } : {}),
      ...(input.endDate !== undefined
        ? { endDate: input.endDate ? normalizeDateToDayStart(new Date(input.endDate)) : null }
        : {}),
      ...(input.nextExecutionDate !== undefined
        ? { nextExecutionDate: normalizeDateToDayStart(new Date(input.nextExecutionDate)) }
        : {}),
    });

    return mapRecurringToDto(updated);
  }

  async pause(userId: string, id: string): Promise<RecurringRuleDto> {
    const existing = await this.recurringRepository.findByIdAndUser(id, userId);
    if (!existing) {
      throw new NotFoundException("Recurring rule not found");
    }
    const updated = await this.recurringRepository.updateById(id, { isActive: false });
    return mapRecurringToDto(updated);
  }

  async resume(userId: string, id: string): Promise<RecurringRuleDto> {
    const existing = await this.recurringRepository.findByIdAndUser(id, userId);
    if (!existing) {
      throw new NotFoundException("Recurring rule not found");
    }
    if (existing.endDate && existing.nextExecutionDate > existing.endDate) {
      throw new BadRequestException("Cannot resume a recurring rule past its end date");
    }
    const updated = await this.recurringRepository.updateById(id, { isActive: true });
    return mapRecurringToDto(updated);
  }

  async remove(userId: string, id: string): Promise<void> {
    const existing = await this.recurringRepository.findByIdAndUser(id, userId);
    if (!existing) {
      throw new NotFoundException("Recurring rule not found");
    }
    await this.recurringRepository.deleteById(id);
  }

  async getExecutions(userId: string, id: string) {
    const existing = await this.recurringRepository.findByIdAndUser(id, userId);
    if (!existing) {
      throw new NotFoundException("Recurring rule not found");
    }
    return this.recurringRepository.findExecutionsByRule(id, userId);
  }

  /**
   * Executes a single recurring rule idempotently for a given executionDate.
   * Uses DB unique constraints on (recurringRuleId, executionDate) to prevent duplicate creation.
   */
  async generateTransaction(
    userId: string,
    ruleId: string,
    executionDateInput?: Date,
  ) {
    const rule = await this.recurringRepository.findByIdAndUser(ruleId, userId);
    if (!rule) {
      throw new NotFoundException("Recurring rule not found");
    }
    if (!rule.isActive) {
      throw new BadRequestException("Recurring rule is paused or inactive");
    }

    const execDate = normalizeDateToDayStart(executionDateInput ?? rule.nextExecutionDate);
    if (rule.endDate && execDate > rule.endDate) {
      throw new BadRequestException("Execution date exceeds recurring rule end date");
    }

    const existingExecution = await this.recurringRepository.findExecution(
      rule.id,
      execDate,
    );
    if (existingExecution) {
      throw new ConflictException(
        `Transaction already generated for rule ${rule.id} on ${execDate.toISOString().slice(0, 10)}`,
      );
    }

    return this.executeRuleIdempotently(rule.id, userId, execDate);
  }

  async processDueRules(userId?: string, asOfInput?: Date) {
    const asOf = normalizeDateToDayStart(asOfInput ?? new Date());
    const dueRules = await this.recurringRepository.findDueRules(asOf, userId);

    let processed = 0;
    let skipped = 0;
    let failed = 0;

    for (const rule of dueRules) {
      let currentExecDate = normalizeDateToDayStart(rule.nextExecutionDate);
      // Catch up if missed cycles, bounded to 12 cycles per run for safety
      let cycles = 0;
      while (currentExecDate <= asOf && cycles < 12) {
        if (rule.endDate && currentExecDate > rule.endDate) {
          await this.recurringRepository.updateById(rule.id, { isActive: false });
          break;
        }

        const existingExec = await this.recurringRepository.findExecution(
          rule.id,
          currentExecDate,
        );
        if (existingExec) {
          skipped += 1;
          currentExecDate = computeNextRecurringDate(currentExecDate, rule.frequency);
          cycles += 1;
          continue;
        }

        try {
          await this.executeRuleIdempotently(rule.id, rule.userId, currentExecDate);
          processed += 1;
        } catch (err) {
          failed += 1;
          logger.error("Failed to execute recurring rule", {
            ruleId: rule.id,
            executionDate: currentExecDate.toISOString(),
            error: err instanceof Error ? err.message : String(err),
          });
          await this.recurringRepository.createExecution({
            recurringRuleId: rule.id,
            userId: rule.userId,
            executionDate: currentExecDate,
            status: RecurringExecutionStatus.FAILED,
            errorMessage: err instanceof Error ? err.message : String(err),
          }).catch(() => undefined);
          break;
        }

        currentExecDate = computeNextRecurringDate(currentExecDate, rule.frequency);
        cycles += 1;
      }
    }

    return { processed, skipped, failed };
  }

  private async executeRuleIdempotently(
    ruleId: string,
    userId: string,
    execDate: Date,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const rule = await this.recurringRepository.findByIdAndUser(ruleId, userId, tx);
      if (!rule) {
        throw new NotFoundException("Recurring rule not found");
      }

      const already = await this.recurringRepository.findExecution(rule.id, execDate, tx);
      if (already) {
        throw new ConflictException("Recurring execution already recorded for this date");
      }

      const createdTx = await this.transactionsService.createInTransaction(tx, userId, {
        accountId: rule.accountId,
        transactionType: rule.transactionType,
        categoryId: rule.categoryId,
        subcategoryId: rule.subcategoryId,
        amount: rule.amount,
        transactionDate: execDate,
        description: rule.description ?? `Recurring ${rule.frequency.toLowerCase()} transaction`,
        source: TransactionSource.RECURRING,
        status: TransactionStatus.CONFIRMED,
        recurringRuleId: rule.id,
        recurringExecutionDate: execDate,
      });

      const execution = await this.recurringRepository.createExecution(
        {
          recurringRuleId: rule.id,
          userId,
          transactionId: createdTx.id,
          executionDate: execDate,
          status: RecurringExecutionStatus.SUCCESS,
        },
        tx,
      );

      const nextDate = computeNextRecurringDate(execDate, rule.frequency);
      const shouldDeactivate = rule.endDate !== null && nextDate > rule.endDate;

      await this.recurringRepository.updateById(
        rule.id,
        {
          nextExecutionDate: nextDate,
          ...(shouldDeactivate ? { isActive: false } : {}),
        },
        tx,
      );

      return { execution, transaction: createdTx };
    });
  }

  private async validateCategory(
    userId: string,
    transactionType: "INCOME" | "EXPENSE",
    categoryId: string,
    subcategoryId: string | null,
  ): Promise<void> {
    const category = await this.categoriesRepository.findByIdAndUser(categoryId, userId);
    if (!category || !category.isActive) {
      throw new NotFoundException("Category not found or inactive");
    }

    const expectedType =
      transactionType === TransactionType.INCOME
        ? CategoryType.INCOME
        : CategoryType.EXPENSE;

    if (category.type !== expectedType) {
      throw new BadRequestException(
        `Recurring ${transactionType} requires a ${expectedType} category`,
      );
    }

    if (subcategoryId) {
      const sub = await this.categoriesRepository.findByIdAndUser(subcategoryId, userId);
      if (!sub || !sub.isActive || sub.parentId !== category.id) {
        throw new BadRequestException("Invalid subcategory for selected category");
      }
    }
  }
}
