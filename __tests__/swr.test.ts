import { it, expect } from "vitest";
import { buildSWRSensitivity } from "../lib/swr";
import { calculate } from "../lib/retirement";
import { toNominalValue } from "../lib/inflation";

it("the 4% row agrees with the main plan", () => {
  const plan = calculate({
    currentAge: 30, retirementAge: 55, currentAssets: 50000, monthlyPassiveIncome: 5000,
    monthlySalary: 8000, salaryGrowth: 0.03, portfolio: { stocks: 0, options: 0, funds: 0, cash: 0 },
  });
  const row = buildSWRSensitivity(toNominalValue(5000, 25), 50000, 30, 55, 0.03).find((s) => s.swr === 0.04)!;
  expect(row.requiredNestEgg).toBe(plan.targetNestEgg);
  row.paths.forEach((p, i) =>
    expect(Math.abs(p.monthlySavingsNeeded - plan.paths[i].monthlySavingsNeeded)).toBeLessThanOrEqual(1));
});
