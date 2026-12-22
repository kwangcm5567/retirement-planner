export type VehicleKind = "motorcycle" | "car";

export interface VehicleInputs {
  price: number;            // on-road price including COE
  omvAbove20k: boolean;     // cars only: decides the MAS loan cap
  downPaymentPct: number;   // 0–1
  loanTenureYears: number;
  flatRate: number;         // annual flat rate, e.g. 0.028
  insuranceYearly: number;
  roadTaxYearly: number;
  fuelMonthly: number;
  parkingMonthly: number;   // season parking + ERP
  maintenanceYearly: number;
  ownershipYears: number;
  residualValue: number;
}

export interface VehicleResult {
  downPaymentPct: number;   // after applying the MAS minimum
  downPayment: number;
  loanAmount: number;
  loanTenureYears: number;
  installment: number;
  totalInterest: number;
  effectiveRate: number;    // reducing-balance equivalent of the flat rate
  runningMonthly: number;
  monthlyDuringLoan: number;
  totalCost: number;
  averageMonthlyCost: number;
}

export const MAX_CAR_TENURE_YEARS = 7;

export function minDownPaymentPct(kind: VehicleKind, omvAbove20k: boolean): number {
  if (kind === "motorcycle") return 0;
  return omvAbove20k ? 0.4 : 0.3;
}

export function effectiveAnnualRate(flatRate: number, tenureYears: number): number {
  if (flatRate <= 0 || tenureYears <= 0) return 0;
  const n = tenureYears * 12;
  const payment = (1 + flatRate * tenureYears) / n;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const r = (lo + hi) / 2;
    if ((1 - Math.pow(1 + r, -n)) / r > 1 / payment) lo = r;
    else hi = r;
  }
  return lo * 12;
}

export function calculateVehicle(kind: VehicleKind, v: VehicleInputs): VehicleResult {
  const downPaymentPct = Math.min(1, Math.max(v.downPaymentPct, minDownPaymentPct(kind, v.omvAbove20k)));
  const downPayment = Math.round(v.price * downPaymentPct);
  const loanAmount = v.price - downPayment;

  const maxTenure = kind === "car" ? MAX_CAR_TENURE_YEARS : 10;
  const loanTenureYears = Math.min(maxTenure, Math.max(1, v.loanTenureYears));
  const totalInterest = Math.round(loanAmount * v.flatRate * loanTenureYears);
  const installment = Math.round((loanAmount + totalInterest) / (loanTenureYears * 12));

  const runningMonthly = Math.round(
    (v.insuranceYearly + v.roadTaxYearly + v.maintenanceYearly) / 12 + v.fuelMonthly + v.parkingMonthly
  );
  const months = Math.max(1, v.ownershipYears) * 12;
  const totalCost = v.price + totalInterest + runningMonthly * months - v.residualValue;

  return {
    downPaymentPct, downPayment, loanAmount, loanTenureYears, installment, totalInterest,
    effectiveRate: loanAmount > 0 ? effectiveAnnualRate(v.flatRate, loanTenureYears) : 0,
    runningMonthly,
    monthlyDuringLoan: installment + runningMonthly,
    totalCost,
    averageMonthlyCost: Math.round(totalCost / months),
  };
}
