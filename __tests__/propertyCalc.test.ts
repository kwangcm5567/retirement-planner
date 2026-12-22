import { describe, it, expect } from "vitest";
import {
  buyScenario, calculateBSD, calculatePropertyPurchase, computeBuyTiming,
  enhancedHousingGrant, housingGrants, loanFromPayment, maxAffordablePriceNow, monthlyMortgagePayment, type BuyTimingInputs,
} from "../lib/propertyCalc";

const base: BuyTimingInputs = {
  propertyType: "private", loanType: "bank", isFamily: true, largeFlat: false, coBuyerSalary: 0,
  salaryGrowth: 0, priceGrowth: 0,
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

describe("growth assumptions", () => {
  it("price and savings compound with the wait", () => {
    const s = buyScenario({ ...base, salaryGrowth: 0.1, priceGrowth: 0.05 }, 2);
    expect(s.price).toBe(Math.round(1_500_000 * 1.05 ** 2));
    expect(s.cashAvailable).toBe(100_000 + 24_000 + 26_400);
  });
});

describe("HDB", () => {
  const flat: BuyTimingInputs = {
    ...base, propertyType: "hdb_resale", loanType: "hdb", purchasePrice: 500_000, monthlySalary: 5000, coBuyerSalary: 3000,
  };

  it("grant bands", () => {
    expect(enhancedHousingGrant(1500, true)).toBe(120_000);
    expect(enhancedHousingGrant(1501, true)).toBe(110_000);
    expect(enhancedHousingGrant(9000, true)).toBe(5_000);
    expect(enhancedHousingGrant(9001, true)).toBe(0);
    expect(enhancedHousingGrant(750, false)).toBe(60_000);
    expect(enhancedHousingGrant(4500, false)).toBe(2_500);
    expect(housingGrants(flat, 8000)).toBe(100_000);
    expect(housingGrants({ ...flat, propertyType: "hdb_bto" }, 8000)).toBe(20_000);
    expect(housingGrants({ ...flat, propertyCount: 2 }, 8000)).toBe(0);
  });

  it("HDB loan: no compulsory cash, 2.6%, 25-year cap, MSR 30%", () => {
    const r = calculatePropertyPurchase({ ...flat, loanTenureYears: 30 });
    expect(r.minCashDP).toBe(0);
    expect(r.rules.tenureYears).toBe(25);
    expect(r.monthlyMortgage).toBe(monthlyMortgagePayment(375_000, 0.026, 25));
    const s = buyScenario({ ...flat, purchasePrice: 2_000_000, maxMonthlyCash: 50_000 }, 0);
    expect(monthlyMortgagePayment(s.loanAmount, 0.03, 25) / 8000).toBeLessThanOrEqual(0.3001);
  });

  it("blocks ineligible buyers", () => {
    expect(buyScenario({ ...flat, citizenshipStatus: "foreigner" }, 0).feasible).toBe(false);
    expect(buyScenario({ ...flat, monthlySalary: 14_000 }, 0).issues.length).toBeGreaterThan(0);
    expect(buyScenario({ ...flat, monthlySalary: 14_000, loanType: "bank" }, 0).issues).toEqual([]);
    expect(buyScenario({ ...flat, isFamily: false, coBuyerSalary: 0 }, 4).issues.length).toBe(1);
    expect(buyScenario({ ...flat, isFamily: false, coBuyerSalary: 0 }, 5).issues).toEqual([]);
  });
});
