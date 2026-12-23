import { describe, it, expect } from "vitest";
import {
  calculate, calculateAchievable,
  RetirementInputs, PATHS, fmt, pct,
} from "../lib/retirement";

const BASE_INPUTS: RetirementInputs = {
  currentAge: 30,
  retirementAge: 55,
  currentAssets: 50000,
  monthlyPassiveIncome: 5000,
  monthlySalary: 8000,
  portfolio: { stocks: 0, options: 0, funds: 0, cash: 0 },
};

describe("calculate()", () => {
  it("returns one path per PATHS entry", () => {
    const result = calculate(BASE_INPUTS);
    expect(result.paths.length).toBe(PATHS.length);
  });

  it("targetNestEgg is inflation-adjusted: larger than simple (income*12/0.04)", () => {
    const result = calculate(BASE_INPUTS);
    const naiveTarget = BASE_INPUTS.monthlyPassiveIncome * 12 / 0.04;
    // 25 years of 3% inflation should make target significantly larger
    expect(result.targetNestEgg).toBeGreaterThan(naiveTarget);
  });

  it("yearsToRetirement is correct", () => {
    const result = calculate(BASE_INPUTS);
    expect(result.yearsToRetirement).toBe(25);
  });

  it("property equity reduces monthly savings needed", () => {
    const withProperty = calculate({
      ...BASE_INPUTS,
      propertyValue: 500000,
      propertyLoan: 200000, // net equity = $300k
    });
    const without = calculate(BASE_INPUTS);
    // More starting assets → less monthly savings needed
    const withPath = withProperty.paths[0].monthlySavingsNeeded;
    const withoutPath = without.paths[0].monthlySavingsNeeded;
    expect(withPath).toBeLessThan(withoutPath);
  });

  it("propertyEquity is exposed in result", () => {
    const result = calculate({
      ...BASE_INPUTS,
      propertyValue: 600000,
      propertyLoan: 100000,
    });
    expect(result.propertyEquity).toBe(500000);
  });

  it("zero property values produce zero equity", () => {
    const result = calculate(BASE_INPUTS);
    expect(result.propertyEquity).toBe(0);
  });

  it("salaryBreakdown savingsRate is based on take-home (after CPF), not gross", () => {
    const result = calculate(BASE_INPUTS);
    const path = result.paths[1]; // moderate
    if (!path.salaryBreakdown) return;
    // CPF employee for age 30: 20% of min(8000, 8000) = 1600
    // takeHome = 8000 - 1600 = 6400
    // savingsRate = monthlySavingsNeeded / takeHome, NOT / 8000
    const sb = path.salaryBreakdown;
    expect(sb.takeHome).toBeGreaterThan(0);
    expect(sb.takeHome).toBeLessThan(BASE_INPUTS.monthlySalary);
    // Rate should equal savings / takeHome
    const recomputed = path.monthlySavingsNeeded / sb.takeHome;
    expect(sb.savingsRate).toBeCloseTo(recomputed, 2);
  });

  it("feasible=false when monthlySavingsNeeded > takeHome", () => {
    // Very aggressive target with low salary → conservative path must be infeasible
    const result = calculate({
      ...BASE_INPUTS,
      currentAge: 30,
      retirementAge: 32, // only 2 years
      currentAssets: 0,
      monthlyPassiveIncome: 20000, // huge target
      monthlySalary: 3000,
    });
    // At least one path should be infeasible
    const infeasible = result.paths.filter((p) => !p.feasible);
    expect(infeasible.length).toBeGreaterThan(0);
  });

  it("verdict 'free' when monthlySavingsNeeded = 0", () => {
    const result = calculate({
      ...BASE_INPUTS,
      currentAssets: 100_000_000, // already have more than enough
    });
    result.paths.forEach((p) => {
      if (p.salaryBreakdown) {
        expect(p.salaryBreakdown.verdict).toBe("free");
        expect(p.monthlySavingsNeeded).toBe(0);
      }
    });
  });

  it("yearlyProjection starts at currentAge and ends at retirementAge", () => {
    const result = calculate(BASE_INPUTS);
    const proj = result.paths[0].yearlyProjection;
    expect(proj[0].age).toBe(BASE_INPUTS.currentAge);
    expect(proj[proj.length - 1].age).toBe(BASE_INPUTS.retirementAge);
  });

  it("without salary: no salaryBreakdown, recommendedPathKey undefined", () => {
    const result = calculate({ ...BASE_INPUTS, monthlySalary: 0 });
    result.paths.forEach((p) => expect(p.salaryBreakdown).toBeUndefined());
    expect(result.recommendedPathKey).toBeUndefined();
  });
});

describe("calculateAchievable()", () => {
  it("returns 6 scenarios (one per SAVINGS_RATE)", () => {
    const result = calculateAchievable(30, 55, 50000, 8000, { stocks: 0, options: 0, funds: 0, cash: 0 });
    expect(result.scenarios.length).toBe(6);
  });

  it("monthlySavings in scenarios is based on take-home, not gross salary", () => {
    const result = calculateAchievable(30, 55, 50000, 8000, { stocks: 0, options: 0, funds: 0, cash: 0 });
    // For age 30: CPF employee = 20% of min(8000, 8000) = 1600; takeHome = 6400
    // 10% scenario: monthlySavings = 640, NOT 800 (10% of gross)
    const tenPct = result.scenarios.find((s) => s.savingsRate === 0.1)!;
    expect(tenPct.monthlySavings).toBeLessThan(8000 * 0.1); // less than gross-based
    expect(tenPct.monthlySavings).toBeGreaterThan(0);
  });

  it("monthlyLeftover = takeHome - monthlySavings", () => {
    const result = calculateAchievable(30, 55, 50000, 8000, { stocks: 0, options: 0, funds: 0, cash: 0 });
    result.scenarios.forEach((s) => {
      expect(s.monthlyLeftover).toBeCloseTo(s.takeHome - s.monthlySavings, 0);
    });
  });

  it("sweet.monthlySavings + sweet.monthlyLeftover = sweet.takeHome", () => {
    const result = calculateAchievable(30, 55, 50000, 8000, { stocks: 0, options: 0, funds: 0, cash: 0 });
    expect(result.sweet.monthlySavings + result.sweet.monthlyLeftover).toBe(result.sweet.takeHome);
  });

  it("property equity increases passive income outcome", () => {
    const without = calculateAchievable(30, 55, 50000, 8000, { stocks: 0, options: 0, funds: 0, cash: 0 });
    const with_ = calculateAchievable(30, 55, 50000, 8000, { stocks: 0, options: 0, funds: 0, cash: 0 }, 500000, 200000);
    expect(with_.sweet.path.monthlyPassiveIncome).toBeGreaterThan(without.sweet.path.monthlyPassiveIncome);
  });

  it("rationale string mentions CPF deduction", () => {
    const result = calculateAchievable(30, 55, 50000, 8000, { stocks: 0, options: 0, funds: 0, cash: 0 });
    expect(result.sweet.rationale).toContain("CPF");
  });

  it("higher salary produces higher passive income", () => {
    const low = calculateAchievable(30, 55, 0, 3000, { stocks: 0, options: 0, funds: 0, cash: 0 });
    const high = calculateAchievable(30, 55, 0, 12000, { stocks: 0, options: 0, funds: 0, cash: 0 });
    expect(high.sweet.path.monthlyPassiveIncome).toBeGreaterThan(low.sweet.path.monthlyPassiveIncome);
  });
});

describe("expenses limit the plan", () => {
  const none = { stocks: 0, options: 0, funds: 0, cash: 0 };
  const plan = (expenses: number) => calculateAchievable(30, 55, 50000, 8000, none, 0, 0, 0, expenses);

  it("recommends only what is left after expenses, on the moderate path", () => {
    const { sweet, scenarios } = plan(4000); // take-home 6400 -> 2400 left -> 37.5%
    expect(sweet.savingsRate).toBe(0.3);
    expect(sweet.path.key).toBe("moderate");
    expect(scenarios.filter((s) => s.affordable).length).toBe(3);
  });
  it("tight budgets get their own row", () => {
    const { sweet, scenarios } = plan(6000); // 400 left -> 6.25%
    expect(sweet.savingsRate).toBe(0.06);
    expect(sweet.monthlySavings).toBeLessThanOrEqual(400);
    expect(scenarios.length).toBe(7);
  });
  it("overspending saves nothing", () => {
    const r = plan(7000);
    expect(r.sweet.monthlySavings).toBe(0);
    expect(r.availableForSavings).toBe(-600);
  });
  it("target mode treats expenses as spent and picks the least risky feasible path", () => {
    const loose = calculate(BASE_INPUTS);
    const tight = calculate({ ...BASE_INPUTS, monthlyExpenses: 5000 });
    expect(tight.paths.filter((p) => p.feasible).length).toBeLessThan(loose.paths.filter((p) => p.feasible).length);
    tight.paths.filter((p) => p.feasible).forEach((p) => expect(p.monthlySavingsNeeded).toBeLessThanOrEqual(1400));
    expect(tight.recommendedPathKey).toBe(tight.paths.find((p) => p.feasible)?.key);
  });
});

describe("fmt()", () => {
  it("formats millions with 2dp", () => {
    expect(fmt(1_500_000)).toBe("$1.50M");
  });
  it("formats thousands with 1dp", () => {
    expect(fmt(12345)).toBe("$12.3k");
  });
  it("formats small amounts as integer", () => {
    expect(fmt(500)).toBe("$500");
  });
});

describe("pct()", () => {
  it("converts 0.37 to 37%", () => {
    expect(pct(0.37)).toBe("37%");
  });
});
