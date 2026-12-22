import { describe, it, expect } from "vitest";
import { calculateVehicle, effectiveAnnualRate, type VehicleInputs } from "../lib/vehicleCalc";

const base: VehicleInputs = {
  price: 100_000, omvAbove20k: true, downPaymentPct: 0.4, loanTenureYears: 5, flatRate: 0.03,
  insuranceYearly: 1200, roadTaxYearly: 600, fuelMonthly: 200, parkingMonthly: 100,
  maintenanceYearly: 600, ownershipYears: 10, residualValue: 5000,
};

describe("calculateVehicle", () => {
  it("computes flat-rate instalment and total cost", () => {
    const r = calculateVehicle("car", base);
    expect(r.loanAmount).toBe(60_000);
    expect(r.totalInterest).toBe(9_000);
    expect(r.installment).toBe(1_150);
    expect(r.runningMonthly).toBe(500);
    expect(r.totalCost).toBe(100_000 + 9_000 + 60_000 - 5_000);
  });

  it("enforces MAS car limits but not on motorcycles", () => {
    const low = { ...base, downPaymentPct: 0.1, loanTenureYears: 9 };
    expect(calculateVehicle("car", low).downPayment).toBe(40_000);
    expect(calculateVehicle("car", { ...low, omvAbove20k: false }).downPayment).toBe(30_000);
    expect(calculateVehicle("car", low).loanTenureYears).toBe(7);
    expect(calculateVehicle("motorcycle", low).downPayment).toBe(10_000);
  });

  it("effective rate reproduces the flat-rate instalment", () => {
    const r = effectiveAnnualRate(0.03, 5) / 12;
    expect((60_000 * r) / (1 - Math.pow(1 + r, -60))).toBeCloseTo(1_150, 2);
    expect(effectiveAnnualRate(0, 5)).toBe(0);
  });
});
