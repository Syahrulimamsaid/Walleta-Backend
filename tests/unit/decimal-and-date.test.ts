import { describe, expect, it } from "bun:test";
import { RecurringFrequency } from "../../generated/prisma/enums";
import {
  addDecimal,
  formatMoney,
  mulDecimal,
  subDecimal,
} from "../../src/common/helpers/decimal.helper";
import {
  decryptSensitive,
  encryptSensitive,
  maskAccountNumber,
  sha256,
} from "../../src/common/utils/crypto.util";
import {
  computeNextRecurringDate,
  getPreviousMonth,
} from "../../src/common/utils/date.util";

describe("Decimal Helper", () => {
  it("avoids floating point rounding errors", () => {
    const result = addDecimal("0.1", "0.2");
    expect(formatMoney(result)).toBe("0.30");

    const tax = mulDecimal("150000.00", "0.11");
    expect(formatMoney(tax)).toBe("16500.00");

    const net = subDecimal("1000000.50", "250000.25");
    expect(formatMoney(net)).toBe("750000.25");
  });
});

describe("Crypto & Masking Utils", () => {
  it("encrypts and decrypts sensitive strings with AES-256-GCM", () => {
    const raw = "1234567890123456";
    const encrypted = encryptSensitive(raw);
    expect(encrypted).not.toBe(raw);
    expect(encrypted.split(":")).toHaveLength(3);
    expect(decryptSensitive(encrypted)).toBe(raw);
  });

  it("masks account numbers properly", () => {
    expect(maskAccountNumber("1234567890")).toBe("******7890");
    expect(maskAccountNumber("1234")).toBe("****");
    expect(maskAccountNumber(null)).toBeNull();
  });

  it("produces deterministic SHA-256 hashes for refresh tokens", () => {
    expect(sha256("token-a")).toBe(sha256("token-a"));
    expect(sha256("token-a")).not.toBe(sha256("token-b"));
  });
});

describe("Date & Recurring Schedule Utils", () => {
  it("clamps monthly recurring dates safely at month-end", () => {
    const jan31 = new Date("2026-01-31T00:00:00.000Z");
    const feb = computeNextRecurringDate(jan31, RecurringFrequency.MONTHLY);
    expect(feb.toISOString()).toBe("2026-02-28T00:00:00.000Z");
  });

  it("computes daily, weekly, and yearly recurring dates", () => {
    const base = new Date("2026-03-10T00:00:00.000Z");
    expect(
      computeNextRecurringDate(base, RecurringFrequency.DAILY).toISOString(),
    ).toBe("2026-03-11T00:00:00.000Z");
    expect(
      computeNextRecurringDate(base, RecurringFrequency.WEEKLY).toISOString(),
    ).toBe("2026-03-17T00:00:00.000Z");
    expect(
      computeNextRecurringDate(base, RecurringFrequency.YEARLY).toISOString(),
    ).toBe("2027-03-10T00:00:00.000Z");
  });

  it("computes previous month across year boundary", () => {
    expect(getPreviousMonth(2026, 1)).toEqual({ year: 2025, month: 12 });
    expect(getPreviousMonth(2026, 5)).toEqual({ year: 2026, month: 4 });
  });
});
