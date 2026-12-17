import { describe, expect, it } from "vitest";
import {
  MoneyError,
  addMoney,
  formatMoney,
  multiplyMoney,
  nle,
  parseMoneyInput,
  percentOfCeil,
  percentOfFloor,
} from "@/lib/money";

describe("money", () => {
  it("converts whole leones to minor units", () => {
    expect(nle(550)).toBe(55_000);
    expect(() => nle(1.5)).toThrow(MoneyError);
  });

  it("formats NLe amounts with grouping and optional cents", () => {
    expect(formatMoney(nle(1200))).toBe("NLe 1,200");
    expect(formatMoney(nle(0))).toBe("NLe 0");
    expect(formatMoney(39_950)).toBe("NLe 399.50");
    expect(formatMoney(5)).toBe("NLe 0.05");
    expect(formatMoney(-nle(50))).toBe("−NLe 50");
  });

  it("rejects non-integer amounts", () => {
    expect(() => addMoney(1, 2.5)).toThrow(MoneyError);
    expect(() => multiplyMoney(100, -1)).toThrow(MoneyError);
    expect(() => multiplyMoney(100, 1.5)).toThrow(MoneyError);
    expect(() => formatMoney(Number.NaN)).toThrow(MoneyError);
  });

  it("rounds deposits up and discounts down", () => {
    expect(percentOfCeil(33_333, 50)).toBe(16_667);
    expect(percentOfFloor(33_333, 50)).toBe(16_666);
    expect(percentOfCeil(1, 1)).toBe(1);
    expect(percentOfCeil(0, 50)).toBe(0);
    expect(() => percentOfCeil(100, 101)).toThrow(MoneyError);
    expect(() => percentOfCeil(100, 12.5)).toThrow(MoneyError);
    expect(() => percentOfCeil(-1, 50)).toThrow(MoneyError);
  });

  it("parses customer-entered amounts without floats", () => {
    expect(parseMoneyInput("400")).toBe(40_000);
    expect(parseMoneyInput("1,200")).toBe(120_000);
    expect(parseMoneyInput("399.5")).toBe(39_950);
    expect(parseMoneyInput("NLe 399.99")).toBe(39_999);
    expect(parseMoneyInput("0.1")).toBe(10);
    expect(parseMoneyInput("abc")).toBeNull();
    expect(parseMoneyInput("-5")).toBeNull();
    expect(parseMoneyInput("1.999")).toBeNull();
    expect(parseMoneyInput("")).toBeNull();
  });

  it("sums and multiplies", () => {
    expect(addMoney()).toBe(0);
    expect(addMoney(nle(550), nle(150))).toBe(nle(700));
    expect(multiplyMoney(nle(150), 3)).toBe(nle(450));
  });
});
