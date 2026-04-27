import { describe, it, expect } from "vitest";
import { buildTaxStrategy } from "../lib/taxStrategy";

describe("buildTaxStrategy (Singapore)", () => {
  it("returns correct structure", () => {
    const strategy = buildTaxStrategy(6000, 1500, 30);
    expect(strategy.accounts).toBeInstanceOf(Array);
    expect(strategy.priority).toBeInstanceOf(Array);
    expect(typeof strategy.marginalBracket).toBe("string");
    expect(typeof strategy.estimatedAnnualTaxSavings).toBe("number");
  });

  it("marginalBracket string contains expected tax rate", () => {
    // Annual salary $72k, after CPF ($72k * 20% = $14.4k) and relief ≈ $56.6k chargeable
    // Chargeable ~$55k → 7% bracket
    const strategy = buildTaxStrategy(6000, 1500, 30);
    expect(strategy.marginalBracket).toContain("7%");
  });

  it("high salary lands in higher bracket", () => {
    // $20k/month = $240k/year, after CPF (capped at $7,400) ≈ $222k chargeable → 19% bracket
    const strategy = buildTaxStrategy(20000, 5000, 35);
    expect(strategy.marginalBracket).toMatch(/19%|18%|20%/);
  });

  it("accounts include cpf_sa and srs types", () => {
    const strategy = buildTaxStrategy(8000, 2000, 30);
    const types = strategy.accounts.map((a) => a.type);
    expect(types).toContain("cpf_sa");
    expect(types).toContain("srs");
  });

  it("totalMonthly does not exceed monthlySavingsNeeded", () => {
    const strategy = buildTaxStrategy(5000, 1200, 28);
    expect(strategy.totalMonthly).toBeLessThanOrEqual(1200 + 10); // allow rounding
  });

  it("no salary → no accounts generated", () => {
    const strategy = buildTaxStrategy(0, 0, 30);
    expect(strategy.accounts.length).toBe(0);
    expect(strategy.totalMonthly).toBe(0);
  });

  it("estimatedAnnualTaxSavings is non-negative", () => {
    const strategy = buildTaxStrategy(7000, 2000, 35);
    expect(strategy.estimatedAnnualTaxSavings).toBeGreaterThanOrEqual(0);
  });

  it("priority list has at least 3 steps", () => {
    const strategy = buildTaxStrategy(6000, 1500, 30);
    expect(strategy.priority.length).toBeGreaterThanOrEqual(3);
  });
});
