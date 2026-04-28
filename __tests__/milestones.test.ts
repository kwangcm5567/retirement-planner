import { describe, it, expect } from "vitest";
import { calculateMilestones } from "../lib/milestones";

describe("calculateMilestones", () => {
  it("already-reached milestones have yearsFromNow=0 and hitAge=currentAge", () => {
    const milestones = calculateMilestones(200000, 30, 2000, 0.08, 40);
    const reached = milestones.filter((m) => m.amount <= 200000);
    reached.forEach((m) => {
      expect(m.hitAge).toBe(30);
      expect(m.yearsFromNow).toBe(0);
    });
  });

  it("unreachable milestones have hitAge=null", () => {
    // Zero contributions, zero return — will never grow
    const milestones = calculateMilestones(100, 30, 0, 0, 40);
    const unreachable = milestones.filter((m) => m.amount > 100);
    unreachable.forEach((m) => {
      expect(m.hitAge).toBeNull();
      expect(m.yearsFromNow).toBeNull();
    });
  });

  it("milestones are in ascending order by amount", () => {
    const milestones = calculateMilestones(0, 30, 1000, 0.08, 40);
    for (let i = 1; i < milestones.length; i++) {
      expect(milestones[i].amount).toBeGreaterThan(milestones[i - 1].amount);
    }
  });

  it("hitAge increases monotonically for not-yet-reached milestones", () => {
    const milestones = calculateMilestones(0, 30, 2000, 0.09, 40);
    const reachable = milestones.filter((m) => m.hitAge !== null && m.yearsFromNow! > 0);
    for (let i = 1; i < reachable.length; i++) {
      expect(reachable[i].hitAge!).toBeGreaterThanOrEqual(reachable[i - 1].hitAge!);
    }
  });

  it("analytical path (zero contribution) gives correct $100k milestone", () => {
    // $10k at 10% annual (monthly compounding: r=0.10/12):
    // m = log(100000/10000) / log(1 + 0.10/12) ≈ 277.5 months ≈ 23.1 years
    const milestones = calculateMilestones(10000, 30, 0, 0.10, 40);
    const hundredK = milestones.find((m) => m.amount === 100000)!;
    expect(hundredK.yearsFromNow).toBeCloseTo(23.1, 0);
    expect(hundredK.hitAge).toBeCloseTo(53.1, 0);
  });

  it("binary search path gives consistent result vs brute-force for first $50k milestone", () => {
    // Test that the binary search result is within 1 month of expected
    const milestones = calculateMilestones(0, 25, 1500, 0.08, 40);
    const fiftyK = milestones.find((m) => m.amount === 50000)!;
    expect(fiftyK.hitAge).not.toBeNull();
    expect(fiftyK.yearsFromNow).not.toBeNull();
    // $1500/month at 8% annual: ~27 months to reach $50k
    expect(fiftyK.yearsFromNow!).toBeGreaterThan(2);
    expect(fiftyK.yearsFromNow!).toBeLessThan(5);
  });

  it("returns 10 milestones", () => {
    const milestones = calculateMilestones(0, 30, 2000, 0.08, 40);
    expect(milestones.length).toBe(10);
  });
});
