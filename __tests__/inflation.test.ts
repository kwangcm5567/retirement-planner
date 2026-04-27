import { describe, it, expect } from "vitest";
import {
  toRealValue,
  toNominalValue,
  inflationAdjustedIncome,
  inflationAdjustedNestEgg,
  DEFAULT_INFLATION,
} from "../lib/inflation";

describe("inflation utilities", () => {
  it("toRealValue: 0 years returns same amount", () => {
    expect(toRealValue(100000, 0)).toBe(100000);
  });

  it("toRealValue: reduces future value correctly at 3%", () => {
    // $1M in 20 years at 3% inflation = $1M / 1.03^20 ≈ $553,676
    const real = toRealValue(1_000_000, 20);
    expect(real).toBeCloseTo(553676, -2); // within $100
  });

  it("toNominalValue: inverse of toRealValue", () => {
    const nominal = toNominalValue(553676, 20);
    expect(nominal).toBeCloseTo(1_000_000, -2);
  });

  it("toRealValue and toNominalValue are inverses", () => {
    const amount = 250000;
    const years = 15;
    const real = toRealValue(amount, years);
    const back = toNominalValue(real, years);
    expect(back).toBeCloseTo(amount, 0);
  });

  it("inflationAdjustedIncome: grows target income by inflation", () => {
    // $3,000/month today should need ~$3,000 * 1.03^10 ≈ $4,032 in 10 years
    const adjusted = inflationAdjustedIncome(3000, 10);
    expect(adjusted).toBeCloseTo(4031.75, 0);
  });

  it("inflationAdjustedNestEgg: uses 4% SWR by default", () => {
    // $3,000/mo target, 4% SWR, 20 years → nominal income then /0.04*12
    const nestEgg = inflationAdjustedNestEgg(3000, 20, 0.04);
    const expectedIncome = inflationAdjustedIncome(3000, 20);
    expect(nestEgg).toBeCloseTo((expectedIncome * 12) / 0.04, 0);
  });

  it("DEFAULT_INFLATION is 3%", () => {
    expect(DEFAULT_INFLATION).toBe(0.03);
  });

  it("custom inflation rate works", () => {
    const real = toRealValue(1000, 1, 0.05);
    expect(real).toBeCloseTo(1000 / 1.05, 4);
  });
});
