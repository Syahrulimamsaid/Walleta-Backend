import { RecurringFrequency } from "../../../generated/prisma/enums";

export function getMonthDateRange(year: number, month: number): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end };
}

export function getYearDateRange(year: number): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
  return { start, end };
}

export function getPreviousMonth(year: number, month: number): { year: number; month: number } {
  if (month === 1) {
    return { year: year - 1, month: 12 };
  }
  return { year, month: month - 1 };
}

export function normalizeDateToDayStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

export function computeNextRecurringDate(
  currentDate: Date,
  frequency: RecurringFrequency,
): Date {
  const year = currentDate.getUTCFullYear();
  const month = currentDate.getUTCMonth();
  const day = currentDate.getUTCDate();

  switch (frequency) {
    case RecurringFrequency.DAILY:
      return new Date(Date.UTC(year, month, day + 1, 0, 0, 0, 0));
    case RecurringFrequency.WEEKLY:
      return new Date(Date.UTC(year, month, day + 7, 0, 0, 0, 0));
    case RecurringFrequency.MONTHLY: {
      const targetMonth = month + 1;
      const daysInTargetMonth = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
      const clampedDay = Math.min(day, daysInTargetMonth);
      return new Date(Date.UTC(year, targetMonth, clampedDay, 0, 0, 0, 0));
    }
    case RecurringFrequency.YEARLY: {
      const targetYear = year + 1;
      const daysInTargetMonth = new Date(Date.UTC(targetYear, month + 1, 0)).getUTCDate();
      const clampedDay = Math.min(day, daysInTargetMonth);
      return new Date(Date.UTC(targetYear, month, clampedDay, 0, 0, 0, 0));
    }
  }
}
