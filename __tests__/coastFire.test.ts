import { describe, it, expect } from "vitest";
import { calculateCoastFire } from "../lib/coastFire";

describe("calculateCoastFire", () => {
  it("isAlreadyCoasting when currentAssets >= coastAmount", () => {
    // If assets are already enough to grow to target with no contributions
    const result = calculateCoastFire(500000, 1000000, 0.07, 40, 55, 1000);
    // coast amount = 1M / 1.07^15 ≈ 362,446
    // 500k > 362k → already coasting
    expect(result.isAlreadyCoasting).toBe(true);
    expect(result.gap).toBe(0);
    expect(result.coastAge).toBeNull();
  });

  it("gap = coastAmount - currentAssets when not coasting", () => {
    const result = calculateCoastFire(10000, 1000000, 0.07, 30, 55, 2000);
    expect(result.gap).toBe(result.coastAmount - 10000);
  });

  it("coastAmount = targetNestEgg / (1+r)^years", () => {
    const target = 1_000_000;
    const r = 0.08;
    const years = 20;
    const result = calculateCoastFire(0, target, r, 35, 55, 0);
    const expected = Math.round(target / Math.pow(1 + r, years));
    expect(result.coastAmount).toBeCloseTo(expected, -2); // within $100
  });

  it("projectionWithContrib has correct length (years+1)", () => {
    const result = calculateCoastFire(50000, 500000, 0.08, 30, 45, 1000);
    expect(result.projectionWithContrib.length).toBe(16); // ages 30–45
  });

  it("projectionCoastOnly starts same and diverges lower", () => {
    const result = calculateCoastFire(100000, 1000000, 0.08, 35, 55, 2000);
    // Both projections start at currentAssets
    expect(result.projectionWithContrib[0].assets).toBe(result.projectionCoastOnly[0].assets);
    // Coast-only ends lower (no contributions)
    const lastWith = result.projectionWithContrib[result.projectionWithContrib.length - 1].assets;
    const lastCoast = result.projectionCoastOnly[result.projectionCoastOnly.length - 1].assets;
    expect(lastWith).toBeGreaterThan(lastCoast);
  });

  it("coastAge is reasonable when not already coasting", () => {
    const result = calculateCoastFire(10000, 1_000_000, 0.09, 28, 55, 3000);
    if (result.coastAge !== null) {
      expect(result.coastAge).toBeGreaterThan(28);
      expect(result.coastAge).toBeLessThanOrEqual(55);
    }
  });

  it("no contributions: coastAge is null", () => {
    const result = calculateCoastFire(10000, 1_000_000, 0.09, 28, 55, 0);
    expect(result.coastAge).toBeNull();
  });

  it("currentAssets=0, target=0: isAlreadyCoasting", () => {
    const result = calculateCoastFire(0, 0, 0.08, 30, 50, 1000);
    expect(result.isAlreadyCoasting).toBe(true);
  });
});
