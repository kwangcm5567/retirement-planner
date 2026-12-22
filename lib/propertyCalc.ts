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
  tdsrPct: number;              // mortgage / gross salary (limit 55%)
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

  const tdsrPct = monthlySalary > 0 ? monthlyMortgage / monthlySalary : 0;
  const tdsrBreached = tdsrPct > 0.55;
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

// OA balance after n months of contributions (2.5% annual, monthly compounding)
function oaFV(currentOA: number, monthlyContrib: number, months: number): number {
  const r = 0.025 / 12;
  if (r < 1e-9) return currentOA + monthlyContrib * months;
  return currentOA * Math.pow(1 + r, months) +
    monthlyContrib * (Math.pow(1 + r, months) - 1) / r;
}

// Months until OA reaches target (analytical solution, falls back to search)
function monthsUntilOA(currentOA: number, monthlyContrib: number, target: number): number | null {
  if (currentOA >= target) return 0;
  if (monthlyContrib <= 0) return null; // will never reach
  const r = 0.025 / 12;
  // (OA + contrib/r)(1+r)^n = target + contrib/r
  const A = currentOA + monthlyContrib / r;
  const B = target + monthlyContrib / r;
  if (A <= 0) return null;
  const n = Math.log(B / A) / Math.log(1 + r);
  return n < 0 ? 0 : Math.ceil(n);
}

export interface BuyTimingScenario {
  yearsFromNow: number;
  oaAtThat: number;
  oaForDP: number;
  cashForDP: number;    // cash still needed for 20%
  totalCashUpfront: number; // cash for 5% + remaining + stamp duty
  monthlyMortgage: number;
  monthlyFromOA: number;
  monthlyFromCash: number;
  mortgageTakeHomePct: number;
  tdsrBreached: boolean;
}

export interface BuyTimingResult {
  monthsToOASufficient: number | null; // months until OA covers full 20%
  yearsToOASufficient: number | null;
  oaRequiredForDP: number;
  oaProgressPct: number; // currentOA / required, capped at 100
  scenarios: BuyTimingScenario[];
}

export function computeBuyTiming(inputs: PropertyCalcInputs): BuyTimingResult {
  const { purchasePrice, currentOA, age, monthlySalary, loanTenureYears,
    annualInterestRate, citizenshipStatus, propertyCount } = inputs;

  const { bsd, absd } = {
    bsd: calculateBSD(purchasePrice),
    absd: calculateABSD(purchasePrice, citizenshipStatus, propertyCount),
  };
  const totalStampDuty = bsd + absd;

  const loanAmount = Math.round(purchasePrice * 0.75);
  const minCashDP = Math.round(purchasePrice * 0.05);
  const oaRequiredForDP = Math.round(purchasePrice * 0.20);

  const monthlyMortgage = monthlyMortgagePayment(loanAmount, annualInterestRate, loanTenureYears);
  const cpf = calculateCPFMonthly(age, monthlySalary);
  const monthlyOAContrib = cpf.toOA;
  const { takeHome } = cpf;
  const tdsrBreached = monthlySalary > 0 && monthlyMortgage / monthlySalary > 0.55;

  const monthsNeeded = monthsUntilOA(currentOA, monthlyOAContrib, oaRequiredForDP);
  const yearsToOASufficient = monthsNeeded === null ? null : Math.ceil(monthsNeeded / 12);

  const SCENARIO_YEARS = [0, 1, 2, 3, 5, 7, 10];
  const scenarios: BuyTimingScenario[] = SCENARIO_YEARS.map((y) => {
    const oaAtThat = Math.round(oaFV(currentOA, monthlyOAContrib, y * 12));
    const oaForDP = Math.min(oaAtThat, oaRequiredForDP);
    const cashForDP = oaRequiredForDP - oaForDP;
    const totalCashUpfront = minCashDP + cashForDP + totalStampDuty;

    const monthlyFromOA = Math.min(monthlyMortgage, monthlyOAContrib);
    const monthlyFromCash = monthlyMortgage - monthlyFromOA;
    const mortgageTakeHomePct = takeHome > 0 ? monthlyFromCash / takeHome : 0;

    return {
      yearsFromNow: y,
      oaAtThat,
      oaForDP,
      cashForDP,
      totalCashUpfront,
      monthlyMortgage,
      monthlyFromOA,
      monthlyFromCash,
      mortgageTakeHomePct,
      tdsrBreached,
    };
  });

  return {
    monthsToOASufficient: monthsNeeded,
    yearsToOASufficient,
    oaRequiredForDP,
    oaProgressPct: Math.min(100, Math.round((currentOA / Math.max(oaRequiredForDP, 1)) * 100)),
    scenarios,
  };
}
