import { describe, it, expect } from "vitest";
import { runMonteCarlo, runDrawdown, PATH_VOLATILITY } from "../lib/monteCarlo";

describe("runMonteCarlo", () => {
  it("returns successRate between 0 and 1", () => {
    const result = runMonteCarlo({
      currentAssets: 100000,
      monthlyContribution: 1000,
      annualReturn: 0.08,
      annualVolatility: 0.15,
      years: 20,
      targetNestEgg: 1_000_000,
    });
    expect(result.successRate).toBeGreaterThanOrEqual(0);
    expect(result.successRate).toBeLessThanOrEqual(1);
  });

  it("years=0: success = 1 if currentAssets >= target", () => {
    const result = runMonteCarlo({
      currentAssets: 500000,
      monthlyContribution: 0,
      annualReturn: 0.08,
      annualVolatility: 0.15,
      years: 0,
      targetNestEgg: 300000,
    });
    expect(result.successRate).toBe(1);
  });

  it("years=0: success = 0 if currentAssets < target", () => {
    const result = runMonteCarlo({
      currentAssets: 100000,
      monthlyContribution: 0,
      annualReturn: 0.08,
      annualVolatility: 0.15,
      years: 0,
      targetNestEgg: 500000,
    });
    expect(result.successRate).toBe(0);
  });

  it("p50 is between p10 and p90", () => {
    const result = runMonteCarlo({
      currentAssets: 50000,
      monthlyContribution: 500,
      annualReturn: 0.09,
      annualVolatility: 0.18,
      years: 15,
      targetNestEgg: 500000,
    });
    expect(result.p50).toBeGreaterThan(result.p10);
    expect(result.p90).toBeGreaterThan(result.p50);
  });

  it("yearlyP10/P50/P90 arrays have length = years + 1", () => {
    const result = runMonteCarlo({
      currentAssets: 100000,
      monthlyContribution: 1000,
      annualReturn: 0.07,
      annualVolatility: 0.12,
      years: 10,
      targetNestEgg: 500000,
    });
    expect(result.yearlyP10.length).toBe(11);
    expect(result.yearlyP50.length).toBe(11);
    expect(result.yearlyP90.length).toBe(11);
  });

  it("higher return leads to higher success rate (same target)", () => {
    const lowReturn = runMonteCarlo({
      currentAssets: 50000, monthlyContribution: 1000,
      annualReturn: 0.04, annualVolatility: 0.08,
      years: 20, targetNestEgg: 600000, simCount: 500,
    });
    const highReturn = runMonteCarlo({
      currentAssets: 50000, monthlyContribution: 1000,
      annualReturn: 0.10, annualVolatility: 0.15,
      years: 20, targetNestEgg: 600000, simCount: 500,
    });
    expect(highReturn.successRate).toBeGreaterThan(lowReturn.successRate);
  });
});

describe("PATH_VOLATILITY", () => {
  it("defines volatility for all 4 paths", () => {
    expect(PATH_VOLATILITY.conservative).toBeDefined();
    expect(PATH_VOLATILITY.moderate).toBeDefined();
    expect(PATH_VOLATILITY.aggressive).toBeDefined();
    expect(PATH_VOLATILITY.veryAggressive).toBeDefined();
  });

  it("veryAggressive has highest volatility", () => {
    expect(PATH_VOLATILITY.veryAggressive).toBeGreaterThan(PATH_VOLATILITY.aggressive);
    expect(PATH_VOLATILITY.aggressive).toBeGreaterThan(PATH_VOLATILITY.moderate);
    expect(PATH_VOLATILITY.moderate).toBeGreaterThan(PATH_VOLATILITY.conservative);
  });
});

describe("runDrawdown", () => {
  it("survivalRate is between 0 and 1", () => {
    const result = runDrawdown({
      nestEgg: 1_000_000,
      monthlyWithdrawal: 4000,
      annualReturn: 0.07,
      annualVolatility: 0.15,
      years: 30,
    });
    expect(result.survivalRate).toBeGreaterThanOrEqual(0);
    expect(result.survivalRate).toBeLessThanOrEqual(1);
  });

  it("4% rule with moderate return survives >70% of sims over 30y", () => {
    // Classic 4% rule: $1M nest egg, $40k/year withdrawal, 7% return
    const result = runDrawdown({
      nestEgg: 1_000_000,
      monthlyWithdrawal: 3333, // ≈ $40k/year
      annualReturn: 0.07,
      annualVolatility: 0.15,
      years: 30,
      simCount: 500,
    });
    expect(result.survivalRate).toBeGreaterThan(0.70);
  });

  it("unsustainable withdrawal depletes portfolio in most sims", () => {
    // $1M nest egg, $120k/year withdrawal (12% SWR) — clearly unsustainable
    const result = runDrawdown({
      nestEgg: 1_000_000,
      monthlyWithdrawal: 10000,
      annualReturn: 0.05,
      annualVolatility: 0.15,
      years: 30,
      simCount: 500,
    });
    expect(result.survivalRate).toBeLessThan(0.30);
  });

  it("crash scenario reduces survival rate vs baseline", () => {
    const baseline = runDrawdown({
      nestEgg: 1_000_000, monthlyWithdrawal: 3500,
      annualReturn: 0.07, annualVolatility: 0.15, years: 30, simCount: 300,
    });
    const withCrash = runDrawdown({
      nestEgg: 1_000_000, monthlyWithdrawal: 3500,
      annualReturn: 0.07, annualVolatility: 0.15, years: 30, simCount: 300,
      crashYear: 1, crashMagnitude: 0.40,
    });
    expect(withCrash.survivalRate).toBeLessThanOrEqual(baseline.survivalRate);
  });

  it("yearlyP50/P10/P90 arrays have length = years + 1", () => {
    const result = runDrawdown({
      nestEgg: 500000, monthlyWithdrawal: 2000,
      annualReturn: 0.06, annualVolatility: 0.12, years: 20,
    });
    expect(result.yearlyP50.length).toBe(21);
    expect(result.yearlyP10.length).toBe(21);
    expect(result.yearlyP90.length).toBe(21);
  });
});
