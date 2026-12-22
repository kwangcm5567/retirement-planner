import { describe, it, expect } from "vitest";
import { futureValue } from "../lib/growth";
import { computePurchaseImpact, type RetirementPlan } from "../lib/purchaseImpact";
import { calculate, calculateAchievable } from "../lib/retirement";

describe("futureValue", () => {
  it("matches the annuity formula without growth", () => {
    const g = Math.pow(1.005, 125);
    expect(futureValue(1000, 0.005, 125, 100)).toBeCloseTo(1000 * g + (100 * (g - 1)) / 0.005, 4);
  });
  it("steps contributions up yearly", () => {
    expect(futureValue(0, 0, 24, 100, 0.1)).toBeCloseTo(1200 + 1320, 6);
  });
});

describe("salary growth in the plan", () => {
  const portfolio = { stocks: 0, options: 0, funds: 0, cash: 0 };
  it("target mode needs a lower first-year saving but still hits the target", () => {
    const base = { currentAge: 30, retirementAge: 55, currentAssets: 50000, monthlyPassiveIncome: 5000, monthlySalary: 8000, portfolio };
    const flat = calculate(base);
    const grown = calculate({ ...base, salaryGrowth: 0.03 });
    expect(grown.paths[0].monthlySavingsNeeded).toBeLessThan(flat.paths[0].monthlySavingsNeeded);
    expect(Math.abs(grown.paths[0].yearlyProjection.at(-1)!.assets - grown.targetNestEgg)).toBeLessThan(5);
  });
  it("maximize mode ends with more", () => {
    const a = calculateAchievable(30, 55, 50000, 8000, portfolio);
    const b = calculateAchievable(30, 55, 50000, 8000, portfolio, 0, 0, 0.03);
    expect(b.scenarios[2].paths[0].finalAssets).toBeGreaterThan(a.scenarios[2].paths[0].finalAssets);
  });
});

describe("computePurchaseImpact", () => {
  const plan: RetirementPlan = { assets: 100_000, monthlySavings: 2000, annualReturn: 0.08, salaryGrowth: 0.03, yearsToRetirement: 20 };
  it("no cost, no delay", () => {
    expect(computePurchaseImpact(plan, [])).toEqual({ delayYears: 0, assetsLost: 0 });
  });
  it("bigger costs delay longer", () => {
    const small = computePurchaseImpact(plan, [{ fromMonth: 0, toMonth: 120, monthly: 300 }]);
    const big = computePurchaseImpact(plan, [{ fromMonth: 0, toMonth: 120, monthly: 1500 }]);
    expect(small.delayYears!).toBeGreaterThan(0);
    expect(big.delayYears!).toBeGreaterThan(small.delayYears!);
  });
  it("reports null when it never recovers", () => {
    expect(computePurchaseImpact(plan, [{ fromMonth: 0, toMonth: Infinity, monthly: 5000 }]).delayYears).toBeNull();
  });
});
