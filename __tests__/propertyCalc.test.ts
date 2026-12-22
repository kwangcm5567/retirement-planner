import { describe, it, expect } from "vitest";
import {
  buyScenario, calculateBSD, calculatePropertyPurchase, computeBuyTiming,
  loanFromPayment, maxAffordablePriceNow, monthlyMortgagePayment, type BuyTimingInputs,
} from "../lib/propertyCalc";

const base: BuyTimingInputs = {
  purchasePrice: 1_500_000, currentOA: 0, age: 30, monthlySalary: 8000,
  loanTenureYears: 25, annualInterestRate: 0.035, citizenshipStatus: "citizen", propertyCount: 1,
  existingDebtMonthly: 0, cashSavings: 100_000, monthlyCashSaving: 2000, maxMonthlyCash: 2000,
};

describe("property calculator", () => {
  it("BSD on $1.5M is $44,600", () => expect(calculateBSD(1_500_000)).toBe(44_600));

  it("loanFromPayment inverts monthlyMortgagePayment", () => {
    const pay = monthlyMortgagePayment(500_000, 0.035, 25);
    expect(Math.abs(loanFromPayment(pay, 0.035, 25) - 500_000)).toBeLessThan(200);
  });

  it("TDSR uses the 4% floor and includes other debt", () => {
    const r = calculatePropertyPurchase({ ...base, existingDebtMonthly: 500 });
    expect(r.tdsrPct).toBeCloseTo((monthlyMortgagePayment(1_125_000, 0.04, 25) + 500) / 8000, 6);
  });
});

describe("buy timing", () => {
  it("never calls a year feasible unless instalment, TDSR and cash all fit", () => {
    const { yearsToBuy } = computeBuyTiming(base);
    expect(yearsToBuy).toBeGreaterThan(0);
    const s = buyScenario(base, yearsToBuy!);
    expect(s.monthlyFromCash).toBeLessThanOrEqual(base.maxMonthlyCash + 1);
    expect(monthlyMortgagePayment(s.loanAmount, 0.04, s.tenureYears) / 8000).toBeLessThanOrEqual(0.5501);
    expect(s.cashAvailable).toBeGreaterThanOrEqual(s.cashNeeded);
    expect(buyScenario(base, yearsToBuy! - 1).feasible).toBe(false);
  });

  it("returns null when unreachable", () => {
    expect(computeBuyTiming({ ...base, monthlySalary: 2000, cashSavings: 0, monthlyCashSaving: 0 }).yearsToBuy).toBeNull();
  });

  it("affordable price is feasible and the next step is not", () => {
    const p = maxAffordablePriceNow(base);
    expect(buyScenario({ ...base, purchasePrice: p }, 0).feasible).toBe(true);
    expect(buyScenario({ ...base, purchasePrice: p + 10_000 }, 0).feasible).toBe(false);
  });
});
