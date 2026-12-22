import { calculateCPFMonthly } from "./cpf";

// ── Stamp duty ────────────────────────────────────────────────────────────────

// Buyer's Stamp Duty (BSD) — Singapore 2023 rates
export function calculateBSD(price: number): number {
  const tiers = [
    { cap: 180_000,   rate: 0.01 },
    { cap: 180_000,   rate: 0.02 },
    { cap: 640_000,   rate: 0.03 },
    { cap: 500_000,   rate: 0.04 },
    { cap: 1_500_000, rate: 0.05 },
    { cap: Infinity,  rate: 0.06 },
  ];
  let bsd = 0;
  let remaining = price;
  for (const { cap, rate } of tiers) {
    const taxable = Math.min(remaining, cap);
    bsd += taxable * rate;
    remaining -= taxable;
    if (remaining <= 0) break;
  }
  return Math.round(bsd);
}

// Additional Buyer's Stamp Duty (ABSD) — 2023 rates
const ABSD: Record<string, number[]> = {
  citizen:   [0,    0.20, 0.30],
  pr:        [0.05, 0.30, 0.35],
  foreigner: [0.60, 0.60, 0.60],
};

export function calculateABSD(
  price: number,
  status: "citizen" | "pr" | "foreigner",
  propertyCount: 1 | 2 | 3
): number {
  const rate = ABSD[status][Math.min(propertyCount - 1, 2)];
  return Math.round(price * rate);
}

// ── Loan ──────────────────────────────────────────────────────────────────────

export function monthlyMortgagePayment(
  principal: number,
  annualRate: number,
  tenureYears: number
): number {
  const r = annualRate / 12;
  const n = tenureYears * 12;
  if (r < 1e-9) return Math.round(principal / n);
  return Math.round(principal * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1));
}

export const TDSR_LIMIT = 0.55;
// MAS stress-tests residential loans at no less than 4%
const TDSR_RATE_FLOOR = 0.04;
const MAX_LOAN_END_AGE = 65;

export function loanFromPayment(payment: number, annualRate: number, tenureYears: number): number {
  if (payment <= 0 || tenureYears <= 0) return 0;
  const r = annualRate / 12;
  const n = tenureYears * 12;
  if (r < 1e-9) return Math.floor(payment * n);
  return Math.floor(payment * (1 - Math.pow(1 + r, -n)) / r);
}

export function maxLoanByTDSR(
  monthlySalary: number, existingDebtMonthly: number, annualRate: number, tenureYears: number
): number {
  return loanFromPayment(
    monthlySalary * TDSR_LIMIT - existingDebtMonthly,
    Math.max(annualRate, TDSR_RATE_FLOOR),
    tenureYears
  );
}

// ── Main calculation ──────────────────────────────────────────────────────────

export interface PropertyCalcInputs {
  purchasePrice: number;
  currentOA: number;
  age: number;
  monthlySalary: number;
  loanTenureYears: number;   // 1–30
  annualInterestRate: number; // e.g. 0.035
  citizenshipStatus: "citizen" | "pr" | "foreigner";
  propertyCount: 1 | 2 | 3;
  existingDebtMonthly: number; // car / personal loan instalments, counted in TDSR
}

export interface OAProjectionPoint {
  month: number;
  balance: number;
}

export interface PropertyCalcResult {
  purchasePrice: number;

  // Stamp duties
  bsd: number;
  absd: number;
  totalStampDuty: number;

  // Down payment (bank loan: 25% down, min 5% cash)
  loanAmount: number;           // 75% of purchase price
  minCashDP: number;            // mandatory 5% in cash
  remainingDP: number;          // remaining 20% (OA or cash)
  oaUsedForDP: number;          // how much OA covers the 20%
  cashForDP: number;            // cash still needed for the 20%
  totalCashUpfront: number;     // minCashDP + cashForDP + stamp duty

  // Monthly mortgage
  monthlyMortgage: number;
  monthlyOAContrib: number;     // OA flowing in each month from salary
  monthlyFromOA: number;        // portion of mortgage paid from OA
  monthlyFromCash: number;      // cash portion of mortgage

  // Affordability
  takeHome: number;
  tdsrPct: number;              // (stress-rate mortgage + other debt) / gross salary
  tdsrBreached: boolean;
  mortgageTakeHomePct: number;  // cash mortgage / take-home

  // OA balance after down payment
  oaAfterDP: number;

  // OA projection over loan tenure
  oaProjection: OAProjectionPoint[];
  monthsOASustains: number | null; // null = OA never runs out during loan
}

export function calculatePropertyPurchase(
  inputs: PropertyCalcInputs
): PropertyCalcResult {
  const {
    purchasePrice, currentOA, age, monthlySalary,
    loanTenureYears, annualInterestRate, citizenshipStatus, propertyCount,
    existingDebtMonthly,
  } = inputs;

  const bsd = calculateBSD(purchasePrice);
  const absd = calculateABSD(purchasePrice, citizenshipStatus, propertyCount);
  const totalStampDuty = bsd + absd;

  const loanAmount = Math.round(purchasePrice * 0.75);
  const minCashDP = Math.round(purchasePrice * 0.05);
  const remainingDP = Math.round(purchasePrice * 0.20);

  const oaUsedForDP = Math.min(currentOA, remainingDP);
  const cashForDP = remainingDP - oaUsedForDP;
  const totalCashUpfront = minCashDP + cashForDP + totalStampDuty;

  const monthlyMortgage = monthlyMortgagePayment(loanAmount, annualInterestRate, loanTenureYears);

  const cpf = calculateCPFMonthly(age, monthlySalary);
  const monthlyOAContrib = cpf.toOA;
  const { takeHome } = cpf;

  // OA can pay up to its monthly contribution toward mortgage
  const monthlyFromOA = Math.min(monthlyMortgage, monthlyOAContrib);
  const monthlyFromCash = monthlyMortgage - monthlyFromOA;

  const stressMortgage = monthlyMortgagePayment(
    loanAmount, Math.max(annualInterestRate, TDSR_RATE_FLOOR), loanTenureYears
  );
  const tdsrPct = monthlySalary > 0 ? (stressMortgage + existingDebtMonthly) / monthlySalary : 0;
  const tdsrBreached = tdsrPct > TDSR_LIMIT;
  const mortgageTakeHomePct = takeHome > 0 ? monthlyFromCash / takeHome : 0;

  // OA projection over loan tenure (monthly compounding at 2.5%)
  const OA_MONTHLY_RATE = 0.025 / 12;
  const oaAfterDP = Math.max(0, currentOA - oaUsedForDP);
  const oaProjection: OAProjectionPoint[] = [];
  let oaBal = oaAfterDP;
  let depletionMonth: number | null = null;

  for (let m = 0; m <= loanTenureYears * 12; m++) {
    oaProjection.push({ month: m, balance: Math.round(oaBal) });
    if (oaBal <= 0 && depletionMonth === null && m > 0) {
      depletionMonth = m;
    }
    oaBal = Math.max(0, oaBal * (1 + OA_MONTHLY_RATE) + monthlyOAContrib - monthlyFromOA);
  }

  return {
    purchasePrice, bsd, absd, totalStampDuty,
    loanAmount, minCashDP, remainingDP,
    oaUsedForDP, cashForDP, totalCashUpfront,
    monthlyMortgage, monthlyOAContrib,
    monthlyFromOA, monthlyFromCash,
    takeHome, tdsrPct, tdsrBreached, mortgageTakeHomePct,
    oaAfterDP, oaProjection,
    monthsOASustains: depletionMonth,
  };
}

// ── Buy-timing analysis ───────────────────────────────────────────────────────

function oaFV(currentOA: number, monthlyContrib: number, months: number): number {
  const r = 0.025 / 12;
  const growth = Math.pow(1 + r, months);
  return currentOA * growth + monthlyContrib * (growth - 1) / r;
}

export interface BuyTimingInputs extends PropertyCalcInputs {
  cashSavings: number;
  monthlyCashSaving: number;
  maxMonthlyCash: number; // most cash the buyer will put toward the instalment
}

export interface BuyTimingScenario {
  yearsFromNow: number;
  tenureYears: number;
  loanAmount: number;
  monthlyMortgage: number;
  monthlyFromCash: number;
  oaAvailable: number;
  cashNeeded: number;
  cashAvailable: number;
  feasible: boolean;
}

export interface BuyTimingResult {
  yearsToBuy: number | null; // null = not reachable before the loan must end at 65
  scenarios: BuyTimingScenario[];
}

// The loan is sized to what the buyer can service, so a longer wait helps by
// growing the down payment instead of leaving the instalment unchanged.
export function buyScenario(inputs: BuyTimingInputs, yearsFromNow: number): BuyTimingScenario {
  const {
    purchasePrice, currentOA, age, monthlySalary, loanTenureYears, annualInterestRate,
    citizenshipStatus, propertyCount, existingDebtMonthly,
    cashSavings, monthlyCashSaving, maxMonthlyCash,
  } = inputs;

  const tenureYears = Math.max(0, Math.min(loanTenureYears, MAX_LOAN_END_AGE - age - yearsFromNow));
  let oaAvailable = currentOA;
  for (let y = 0; y < yearsFromNow; y++) {
    oaAvailable = oaFV(oaAvailable, calculateCPFMonthly(age + y, monthlySalary).toOA, 12);
  }
  oaAvailable = Math.round(oaAvailable);
  const cashAvailable = Math.round(cashSavings + monthlyCashSaving * 12 * yearsFromNow);

  const oaContrib = calculateCPFMonthly(age + yearsFromNow, monthlySalary).toOA;
  const loanAmount = Math.max(0, Math.min(
    Math.round(purchasePrice * 0.75),
    maxLoanByTDSR(monthlySalary, existingDebtMonthly, annualInterestRate, tenureYears),
    loanFromPayment(oaContrib + maxMonthlyCash, annualInterestRate, tenureYears),
  ));
  const monthlyMortgage = loanAmount > 0
    ? monthlyMortgagePayment(loanAmount, annualInterestRate, tenureYears) : 0;

  const stampDuty = calculateBSD(purchasePrice)
    + calculateABSD(purchasePrice, citizenshipStatus, propertyCount);
  const minCash = Math.round(purchasePrice * 0.05);
  const cashNeeded = stampDuty + minCash
    + Math.max(0, purchasePrice - loanAmount - minCash - oaAvailable);

  return {
    yearsFromNow, tenureYears, loanAmount, monthlyMortgage,
    monthlyFromCash: Math.max(0, monthlyMortgage - oaContrib),
    oaAvailable, cashNeeded, cashAvailable,
    feasible: cashAvailable >= cashNeeded,
  };
}

export function computeBuyTiming(inputs: BuyTimingInputs): BuyTimingResult {
  let yearsToBuy: number | null = null;
  for (let y = 0; y < MAX_LOAN_END_AGE - inputs.age; y++) {
    if (buyScenario(inputs, y).feasible) {
      yearsToBuy = y;
      break;
    }
  }
  const years = new Set([0, 1, 3, 5, 7, 10, 15]);
  if (yearsToBuy !== null) years.add(yearsToBuy);
  return {
    yearsToBuy,
    scenarios: [...years].sort((a, b) => a - b).map((y) => buyScenario(inputs, y)),
  };
}

// Highest price (to the nearest $10k) that can be bought today
export function maxAffordablePriceNow(inputs: BuyTimingInputs): number {
  let best = 0;
  let hi = 1000; // in $10k units
  while (best < hi) {
    const mid = Math.ceil((best + hi) / 2);
    if (buyScenario({ ...inputs, purchasePrice: mid * 10_000 }, 0).feasible) best = mid;
    else hi = mid - 1;
  }
  return best * 10_000;
}
