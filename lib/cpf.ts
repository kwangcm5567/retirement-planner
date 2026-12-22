// Singapore CPF contribution calculator, by calendar year.
// The Special Account closed in 2025 for members aged 55 and above; for them
// the "sa" figures below go to the Retirement Account.

export interface CPFRates {
  employee: number;  // fraction of wage
  employer: number;
  total: number;
}

export interface CPFAllocation {
  oa: number;  // fraction of total contribution
  sa: number;
  ma: number;
}

export const OW_CEILING_MONTHLY = 8000;

export const currentYear = () => new Date().getFullYear();

const FRS_BY_YEAR: Record<number, number> = { 2026: 220_400, 2027: 228_200 };
const BHS_BY_YEAR: Record<number, number> = { 2026: 79_000, 2027: 83_000 };
const LAST_KNOWN_YEAR = 2027;
const knownYear = (year: number) => Math.min(LAST_KNOWN_YEAR, Math.max(2026, year));

export const getFRS = (year = currentYear()) => FRS_BY_YEAR[knownYear(year)];
export const getERS = (year = currentYear()) => getFRS(year) * 2;
export const getBHS = (year = currentYear()) => BHS_BY_YEAR[knownYear(year)];

interface AgeBand { maxAge: number; rates: CPFRates; alloc: CPFAllocation }

const FULL_RATE: CPFRates = { employee: 0.20, employer: 0.17, total: 0.37 };

const UP_TO_55: AgeBand[] = [
  { maxAge: 35, rates: FULL_RATE, alloc: { oa: 0.6217, sa: 0.1621, ma: 0.2162 } },
  { maxAge: 45, rates: FULL_RATE, alloc: { oa: 0.5677, sa: 0.1891, ma: 0.2432 } },
  { maxAge: 50, rates: FULL_RATE, alloc: { oa: 0.5136, sa: 0.2162, ma: 0.2702 } },
  { maxAge: 55, rates: FULL_RATE, alloc: { oa: 0.4055, sa: 0.3108, ma: 0.2837 } },
];

const ABOVE_65: AgeBand[] = [
  { maxAge: 70,       rates: { employee: 0.075, employer: 0.09,  total: 0.165 }, alloc: { oa: 0.0607, sa: 0.3030, ma: 0.6363 } },
  { maxAge: Infinity, rates: { employee: 0.05,  employer: 0.075, total: 0.125 }, alloc: { oa: 0.08,   sa: 0.08,   ma: 0.84   } },
];

const BANDS_2026: AgeBand[] = [
  ...UP_TO_55,
  { maxAge: 60, rates: { employee: 0.18,  employer: 0.16,  total: 0.34 }, alloc: { oa: 0.3530, sa: 0.3382, ma: 0.3088 } },
  { maxAge: 65, rates: { employee: 0.125, employer: 0.125, total: 0.25 }, alloc: { oa: 0.14,   sa: 0.44,   ma: 0.42   } },
  ...ABOVE_65,
];

const BANDS_2027: AgeBand[] = [
  ...UP_TO_55,
  { maxAge: 60, rates: { employee: 0.19, employer: 0.165, total: 0.355 }, alloc: { oa: 0.3382, sa: 0.3661, ma: 0.2957 } },
  { maxAge: 65, rates: { employee: 0.13, employer: 0.13,  total: 0.26 },  alloc: { oa: 0.1347, sa: 0.4615, ma: 0.4038 } },
  ...ABOVE_65,
];

function getBand(age: number, year: number): AgeBand {
  return (year >= 2027 ? BANDS_2027 : BANDS_2026).find((b) => age <= b.maxAge)!;
}

export function getCPFRates(age: number, year = currentYear()): CPFRates {
  return getBand(age, year).rates;
}

export function getCPFAllocation(age: number, year = currentYear()): CPFAllocation {
  return getBand(age, year).alloc;
}

export interface CPFMonthlyBreakdown {
  age: number;
  grossMonthlySalary: number;
  // Capped wage for CPF computation
  cappedWage: number;
  // Contributions
  employeeContrib: number;
  employerContrib: number;
  totalContrib: number;
  // Allocation
  toOA: number;
  toSA: number;
  toMA: number;
  // Net take-home after employee CPF deduction
  takeHome: number;
  // Effective savings needed OUTSIDE CPF (e.g., SRS / brokerage)
  externalSavingsNeeded: (targetMonthlySavings: number) => number;
}

export function calculateCPFMonthly(
  age: number,
  grossMonthlySalary: number,
  year = currentYear()
): CPFMonthlyBreakdown {
  const { rates, alloc } = getBand(age, year);

  const cappedWage = Math.min(grossMonthlySalary, OW_CEILING_MONTHLY);

  const employeeContrib = Math.round(cappedWage * rates.employee);
  const employerContrib = Math.round(cappedWage * rates.employer);
  const totalContrib = employeeContrib + employerContrib;

  const toOA = Math.round(totalContrib * alloc.oa);
  const toSA = Math.round(totalContrib * alloc.sa);
  const toMA = Math.round(totalContrib * alloc.ma);

  const takeHome = grossMonthlySalary - employeeContrib;

  return {
    age,
    grossMonthlySalary,
    cappedWage,
    employeeContrib,
    employerContrib,
    totalContrib,
    toOA,
    toSA,
    toMA,
    takeHome,
    externalSavingsNeeded: (targetMonthlySavings: number) =>
      Math.max(0, targetMonthlySavings - toOA - toSA),
  };
}

// Project CPF SA balance over years with voluntary top-ups
export function projectCPFSA(
  currentSA: number,
  age: number,
  retirementAge: number,
  monthlySalary: number,
  monthlyVoluntaryTopup = 0,
  salaryGrowth = 0
): { year: number; age: number; balance: number }[] {
  const SA_INTEREST = 0.04;
  const year = currentYear();
  const frs = getFRS(year);

  const points: { year: number; age: number; balance: number }[] = [];
  let balance = currentSA;

  for (let y = 0; y <= retirementAge - age; y++) {
    points.push({ year: y, age: age + y, balance: Math.round(balance) });

    const { toSA } = calculateCPFMonthly(
      age + y, monthlySalary * Math.pow(1 + salaryGrowth, y), year + y
    );
    const annualSA = toSA * 12;
    const annualTopup = Math.min(monthlyVoluntaryTopup * 12, Math.max(0, frs - balance));

    balance = balance * (1 + SA_INTEREST) + annualSA + annualTopup;
    balance = Math.min(balance, getERS(year)); // rough cap
  }

  return points;
}
