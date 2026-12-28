import { Prisma } from "../../database/prisma";

export type DecimalValue = Prisma.Decimal | string | number | null | undefined;

export const ZERO = new Prisma.Decimal(0);

export function toDecimal(value: DecimalValue): Prisma.Decimal {
  if (value === null || value === undefined || value === "") {
    return ZERO;
  }
  if (value instanceof Prisma.Decimal) {
    return value;
  }
  return new Prisma.Decimal(value);
}

export function addDecimal(a: DecimalValue, b: DecimalValue): Prisma.Decimal {
  return toDecimal(a).plus(toDecimal(b));
}

export function subDecimal(a: DecimalValue, b: DecimalValue): Prisma.Decimal {
  return toDecimal(a).minus(toDecimal(b));
}

export function mulDecimal(a: DecimalValue, b: DecimalValue): Prisma.Decimal {
  return toDecimal(a).times(toDecimal(b));
}

export function maxDecimal(a: DecimalValue, b: DecimalValue): Prisma.Decimal {
  const da = toDecimal(a);
  const db = toDecimal(b);
  return da.gte(db) ? da : db;
}

export function isPositive(value: DecimalValue): boolean {
  return toDecimal(value).gt(ZERO);
}

export function isNegative(value: DecimalValue): boolean {
  return toDecimal(value).lt(ZERO);
}

export function formatMoney(value: DecimalValue): string {
  return toDecimal(value).toFixed(2);
}

export function sumDecimals(values: DecimalValue[]): Prisma.Decimal {
  return values.reduce<Prisma.Decimal>((acc, val) => acc.plus(toDecimal(val)), ZERO);
}
