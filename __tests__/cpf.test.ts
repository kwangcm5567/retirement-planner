import { describe, it, expect } from "vitest";
import {
  calculateCPFMonthly,
  getCPFRates,
  getCPFAllocation,
  projectCPFSA,
  OW_CEILING_MONTHLY,
  getFRS,
  getERS,
} from "../lib/cpf";

describe("CPF rates by age", () => {
  it("age ≤55: employee 20%, employer 17%, total 37%", () => {
    const rates = getCPFRates(30);
    expect(rates.employee).toBe(0.20);
    expect(rates.employer).toBe(0.17);
    expect(rates.total).toBe(0.37);
  });

  it("senior rates follow the calendar year", () => {
    expect(getCPFRates(57, 2026)).toEqual({ employee: 0.18, employer: 0.16, total: 0.34 });
    expect(getCPFRates(57, 2027)).toEqual({ employee: 0.19, employer: 0.165, total: 0.355 });
    expect(getCPFRates(63, 2026).total).toBe(0.25);
    expect(getCPFRates(63, 2027).total).toBe(0.26);
  });

  it("wage ceiling and retirement sums", () => {
    expect(OW_CEILING_MONTHLY).toBe(8000);
    expect(getFRS(2026)).toBe(220_400);
    expect(getFRS(2027)).toBe(228_200);
    expect(getERS(2027)).toBe(456_400);
  });
});

describe("CPF allocation", () => {
  it("age ≤35: OA gets ~62%", () => {
    const alloc = getCPFAllocation(28);
    expect(alloc.oa).toBeCloseTo(0.6217, 2);
  });

  it("allocations sum to ~1.0", () => {
    [25, 35, 45, 55, 65].forEach((age) => {
      const alloc = getCPFAllocation(age);
      const sum = alloc.oa + alloc.sa + alloc.ma;
      expect(sum).toBeCloseTo(1.0, 1);
    });
  });
});

describe("calculateCPFMonthly", () => {
  it("salary below OW ceiling: full salary used", () => {
    const result = calculateCPFMonthly(30, 5000);
    expect(result.cappedWage).toBe(5000);
    expect(result.employeeContrib).toBe(Math.round(5000 * 0.20));
    expect(result.employerContrib).toBe(Math.round(5000 * 0.17));
  });

  it("salary above OW ceiling: capped", () => {
    const result = calculateCPFMonthly(30, 10000);
    expect(result.cappedWage).toBe(OW_CEILING_MONTHLY);
    expect(result.employeeContrib).toBe(Math.round(OW_CEILING_MONTHLY * 0.20));
  });

  it("take-home = gross - employee CPF", () => {
    const result = calculateCPFMonthly(30, 6000);
    expect(result.takeHome).toBe(6000 - result.employeeContrib);
  });

  it("OA + SA + MA ≈ totalContrib (rounding within $2)", () => {
    const result = calculateCPFMonthly(35, 5000);
    const sum = result.toOA + result.toSA + result.toMA;
    expect(Math.abs(sum - result.totalContrib)).toBeLessThanOrEqual(2);
  });

  it("externalSavingsNeeded: reduces by OA+SA", () => {
    const result = calculateCPFMonthly(30, 6000);
    const needed = result.externalSavingsNeeded(3000);
    expect(needed).toBe(Math.max(0, 3000 - result.toOA - result.toSA));
  });

  it("externalSavingsNeeded: never negative", () => {
    const result = calculateCPFMonthly(30, 10000);
    expect(result.externalSavingsNeeded(100)).toBe(0);
  });
});

describe("projectCPFSA", () => {
  it("balance grows at 4% when no topup and salary=0", () => {
    const proj = projectCPFSA(100000, 30, 35, 0, 0);
    // After 5 years at 4%: 100000 * 1.04^5 ≈ 121,665
    const finalBalance = proj[proj.length - 1].balance;
    expect(finalBalance).toBeGreaterThan(120000);
    expect(finalBalance).toBeLessThan(125000);
  });

  it("returns yearsTotal + 1 data points", () => {
    const proj = projectCPFSA(50000, 30, 40, 5000, 0);
    expect(proj.length).toBe(11); // years 0–10
  });

  it("balance increases over time with contributions", () => {
    const proj = projectCPFSA(0, 30, 50, 5000, 500);
    for (let i = 1; i < proj.length; i++) {
      expect(proj[i].balance).toBeGreaterThanOrEqual(proj[i - 1].balance);
    }
  });
});
