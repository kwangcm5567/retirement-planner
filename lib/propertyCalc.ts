import { calculateCPFMonthly, currentYear } from "./cpf";
import { futureValue } from "./growth";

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
export const MSR_LIMIT = 0.30; // HDB flats only
export const HDB_LOAN_RATE = 0.026;
const MAX_LOAN_END_AGE = 65;
const OA_RATE = 0.025;

export function loanFromPayment(payment: number, annualRate: number, tenureYears: number): number {
  if (payment <= 0 || tenureYears <= 0) return 0;
  const r = annualRate / 12;
  const n = tenureYears * 12;
  if (r < 1e-9) return Math.floor(payment * n);
  return Math.floor(payment * (1 - Math.pow(1 + r, -n)) / r);
}

// ── Inputs ────────────────────────────────────────────────────────────────────

export type PropertyType = "private" | "hdb_resale" | "hdb_bto";

export interface PropertyCalcInputs {
  propertyType: PropertyType;
  loanType: "bank" | "hdb";  // ignored for private property
  isFamily: boolean;         // HDB application: family nucleus or single
  largeFlat: boolean;        // HDB resale: 5-room or bigger
  purchasePrice: number;
  currentOA: number;
  age: number;
  monthlySalary: number;
  coBuyerSalary: number;
  loanTenureYears: number;
  annualInterestRate: number;
  citizenshipStatus: "citizen" | "pr" | "foreigner";
  propertyCount: 1 | 2 | 3;
  existingDebtMonthly: number; // car / personal loan instalments, counted in TDSR
}

export interface LoanRules {
  isHDB: boolean;
  hdbLoan: boolean;
  ltv: number;
  minCashPct: number;
  annualRate: number;
  stressRate: number;
  tenureYears: number;
}

export function getLoanRules(i: PropertyCalcInputs, yearsFromNow = 0): LoanRules {
  const isHDB = i.propertyType !== "private";
  const hdbLoan = isHDB && i.loanType === "hdb";
  const annualRate = hdbLoan ? HDB_LOAN_RATE : i.annualInterestRate;
  const maxTenure = isHDB ? 25 : 30;
  return {
    isHDB, hdbLoan, annualRate,
    ltv: 0.75,
    minCashPct: hdbLoan ? 0 : 0.05,
    stressRate: Math.max(annualRate, hdbLoan ? 0.03 : 0.04),
    tenureYears: Math.max(0, Math.min(i.loanTenureYears, maxTenure, MAX_LOAN_END_AGE - i.age - yearsFromNow)),
  };
}

function maxLoanByIncome(i: PropertyCalcInputs, rules: LoanRules, income: number): number {
  const limits: number[] = [];
  if (!rules.hdbLoan) limits.push(income * TDSR_LIMIT - i.existingDebtMonthly);
  if (rules.isHDB) limits.push(income * MSR_LIMIT);
  return loanFromPayment(Math.min(...limits), rules.stressRate, rules.tenureYears);
}

// ── HDB eligibility and grants ────────────────────────────────────────────────

export const hdbIncomeCeiling = (isFamily: boolean) => (isFamily ? 16_000 : 8_000);

export function eligibilityIssues(i: PropertyCalcInputs, income: number, buyAge: number): string[] {
  if (i.propertyType === "private") return [];
  const issues: string[] = [];
  const ceiling = hdbIncomeCeiling(i.isFamily);
  const overCeiling = income > ceiling;
  if (i.citizenshipStatus === "foreigner") issues.push("外籍人士不能购买 HDB");
  if (i.propertyType === "hdb_bto") {
    if (i.citizenshipStatus === "pr") issues.push("BTO 需要至少一位新加坡公民申请");
    if (overCeiling) issues.push(`家庭月收入超过 BTO 上限 $${ceiling.toLocaleString()}`);
  }
  if (i.loanType === "hdb") {
    if (i.citizenshipStatus === "pr") issues.push("HDB 贷款需要至少一位新加坡公民");
    if (overCeiling) issues.push(`家庭月收入超过 HDB 贷款上限 $${ceiling.toLocaleString()}，可改选银行贷款`);
  }
  if (!i.isFamily && buyAge < 35) issues.push("单身申请 HDB 须满 35 岁");
  return issues;
}

// Family amounts for each $500 income band, starting at $1,500 and below
const EHG_FAMILY = [120, 110, 105, 95, 90, 80, 70, 65, 55, 50, 40, 30, 25, 20, 10, 5];

export function enhancedHousingGrant(income: number, isFamily: boolean): number {
  if (income <= 0) return 0;
  // Singles: half the income band, half the grant
  const familyIncome = isFamily ? income : income * 2;
  const band = Math.max(0, Math.ceil((familyIncome - 1500) / 500));
  return ((EHG_FAMILY[band] ?? 0) * 1000) / (isFamily ? 1 : 2);
}

export function housingGrants(i: PropertyCalcInputs, income: number): number {
  if (i.propertyType === "private" || i.citizenshipStatus !== "citizen" || i.propertyCount > 1) return 0;
  let total = enhancedHousingGrant(income, i.isFamily);
  if (i.propertyType === "hdb_resale" && income <= hdbIncomeCeiling(i.isFamily)) {
    const family = i.largeFlat ? 50_000 : 80_000;
    total += i.isFamily ? family : family / 2;
  }
  return total;
}

// ── Main calculation ──────────────────────────────────────────────────────────

export interface OAProjectionPoint {
  month: number;
  balance: number;
}

export interface PropertyCalcResult {
  rules: LoanRules;
  issues: string[];
  grants: number;
  purchasePrice: number;
  bsd: number;
  absd: number;
  totalStampDuty: number;
  loanAmount: number;
  minCashDP: number;            // part of the down payment that must be cash
  remainingDP: number;          // rest of the down payment (OA, grants or cash)
  oaUsedForDP: number;          // includes grants, which are paid into OA
  cashForDP: number;
  totalCashUpfront: number;
  monthlyMortgage: number;
  monthlyOAContrib: number;
  monthlyFromOA: number;
  monthlyFromCash: number;
  takeHome: number;
  tdsrPct: number;              // stress-rate mortgage + other debt, over gross income
  msrPct: number;               // stress-rate mortgage over gross income
  limitBreached: boolean;
  mortgageTakeHomePct: number;
  oaAfterDP: number;
  oaProjection: OAProjectionPoint[];
}

// Co-buyer is assumed to be the same age
function householdCPF(i: PropertyCalcInputs, yearsFromNow = 0, salaryGrowth = 0) {
  const g = Math.pow(1 + salaryGrowth, yearsFromNow);
  const year = currentYear() + yearsFromNow;
  const people = [i.monthlySalary, i.coBuyerSalary].map((s) =>
    calculateCPFMonthly(i.age + yearsFromNow, s * g, year));
  return {
    income: people[0].grossMonthlySalary + people[1].grossMonthlySalary,
    toOA: people[0].toOA + people[1].toOA,
    takeHome: people[0].takeHome + people[1].takeHome,
  };
}

function stampDuties(i: PropertyCalcInputs, price: number) {
  const bsd = calculateBSD(price);
  const absd = calculateABSD(price, i.citizenshipStatus, i.propertyCount);
  return { bsd, absd, totalStampDuty: bsd + absd };
}

export function calculatePropertyPurchase(inputs: PropertyCalcInputs): PropertyCalcResult {
  const { purchasePrice, currentOA, age, existingDebtMonthly } = inputs;
  const rules = getLoanRules(inputs);
  const { income, toOA, takeHome } = householdCPF(inputs);
  const duties = stampDuties(inputs, purchasePrice);
  const grants = housingGrants(inputs, income);

  const loanAmount = rules.tenureYears > 0 ? Math.round(purchasePrice * rules.ltv) : 0;
  const minCashDP = Math.round(purchasePrice * rules.minCashPct);
  const remainingDP = purchasePrice - loanAmount - minCashDP;
  const oaUsedForDP = Math.min(currentOA + grants, remainingDP);
  const cashForDP = remainingDP - oaUsedForDP;

  const payment = (rate: number) =>
    loanAmount > 0 ? monthlyMortgagePayment(loanAmount, rate, rules.tenureYears) : 0;
  const monthlyMortgage = payment(rules.annualRate);
  const monthlyFromOA = Math.min(monthlyMortgage, toOA);
  const monthlyFromCash = monthlyMortgage - monthlyFromOA;

  const stressed = payment(rules.stressRate);
  const tdsrPct = income > 0 ? (stressed + existingDebtMonthly) / income : 0;
  const msrPct = income > 0 ? stressed / income : 0;

  const oaAfterDP = currentOA + grants - oaUsedForDP;
  const oaProjection: OAProjectionPoint[] = [];
  let balance = oaAfterDP;
  for (let m = 0; m <= rules.tenureYears * 12; m++) {
    oaProjection.push({ month: m, balance: Math.round(balance) });
    balance = balance * (1 + OA_RATE / 12) + toOA - monthlyFromOA;
  }

  return {
    rules, grants, purchasePrice, ...duties,
    issues: eligibilityIssues(inputs, income, age),
    loanAmount, minCashDP, remainingDP, oaUsedForDP, cashForDP,
    totalCashUpfront: minCashDP + cashForDP + duties.totalStampDuty,
    monthlyMortgage, monthlyOAContrib: toOA, monthlyFromOA, monthlyFromCash, takeHome,
    tdsrPct, msrPct,
    limitBreached: (!rules.hdbLoan && tdsrPct > TDSR_LIMIT) || (rules.isHDB && msrPct > MSR_LIMIT),
    mortgageTakeHomePct: takeHome > 0 ? monthlyFromCash / takeHome : 0,
    oaAfterDP, oaProjection,
  };
}

// ── Buy-timing analysis ───────────────────────────────────────────────────────

export interface BuyTimingInputs extends PropertyCalcInputs {
  cashSavings: number;
  monthlyCashSaving: number;
  maxMonthlyCash: number;  // most cash the buyer will put toward the instalment
  salaryGrowth: number;    // also applied to monthlyCashSaving and maxMonthlyCash
  priceGrowth: number;
}

export interface BuyTimingScenario {
  yearsFromNow: number;
  price: number;
  tenureYears: number;
  loanAmount: number;
  monthlyMortgage: number;
  monthlyFromCash: number;
  cashNeeded: number;
  cashAvailable: number;
  issues: string[];
  feasible: boolean;
}

export interface BuyTimingResult {
  yearsToBuy: number | null; // null = not reachable before the loan must end at 65
  scenarios: BuyTimingScenario[];
}

// The loan is sized to what the buyer can service, so a longer wait helps by
// growing the down payment instead of leaving the instalment unchanged.
export function buyScenario(inputs: BuyTimingInputs, yearsFromNow: number): BuyTimingScenario {
  const { salaryGrowth, priceGrowth } = inputs;
  const rules = getLoanRules(inputs, yearsFromNow);
  const price = Math.round(inputs.purchasePrice * Math.pow(1 + priceGrowth, yearsFromNow));

  let oa = inputs.currentOA;
  let cash = inputs.cashSavings;
  for (let y = 0; y < yearsFromNow; y++) {
    oa = futureValue(oa, OA_RATE / 12, 12, householdCPF(inputs, y, salaryGrowth).toOA);
    cash += inputs.monthlyCashSaving * Math.pow(1 + salaryGrowth, y) * 12;
  }

  const { income, toOA } = householdCPF(inputs, yearsFromNow, salaryGrowth);
  const maxCash = inputs.maxMonthlyCash * Math.pow(1 + salaryGrowth, yearsFromNow);
  const loanAmount = Math.max(0, Math.min(
    Math.round(price * rules.ltv),
    maxLoanByIncome(inputs, rules, income),
    loanFromPayment(toOA + maxCash, rules.annualRate, rules.tenureYears),
  ));
  const monthlyMortgage = loanAmount > 0
    ? monthlyMortgagePayment(loanAmount, rules.annualRate, rules.tenureYears) : 0;

  const minCash = Math.round(price * rules.minCashPct);
  const cashNeeded = Math.round(
    stampDuties(inputs, price).totalStampDuty + minCash
    + Math.max(0, price - loanAmount - minCash - oa - housingGrants(inputs, income))
  );
  const cashAvailable = Math.round(cash);
  const issues = eligibilityIssues(inputs, income, inputs.age + yearsFromNow);

  return {
    yearsFromNow, price, tenureYears: rules.tenureYears, loanAmount, monthlyMortgage,
    monthlyFromCash: Math.max(0, monthlyMortgage - toOA),
    cashNeeded, cashAvailable, issues,
    feasible: issues.length === 0 && cashAvailable >= cashNeeded,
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
