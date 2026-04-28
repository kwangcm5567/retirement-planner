// Singapore CPF contribution calculator (2025 rates)
// Covers employees aged ≤55; employer + employee split; OA/SA/MA allocation
//
// NOTE (2025): CPF Special Account (SA) has been closed for members under age 55
// as of early 2025. Mandatory SA contributions now flow to MediSave/OA under the
// new rules. Voluntary RSTU top-ups to SA are still allowed up to FRS.
// projectCPFSA() models the voluntary top-up trajectory only.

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

// 2025 OW ceiling: $7,400/month; AW ceiling: $102,000 - OW paid in the year
export const OW_CEILING_MONTHLY = 7400;

// Contribution rates by age (employee + employer as fraction of wage)
const RATES_BY_AGE: { maxAge: number; rates: CPFRates }[] = [
  { maxAge: 55,  rates: { employee: 0.20, employer: 0.17, total: 0.37 } },
  { maxAge: 60,  rates: { employee: 0.13, employer: 0.15, total: 0.28 } },
  { maxAge: 65,  rates: { employee: 0.075, employer: 0.09, total: 0.165 } },
  { maxAge: 70,  rates: { employee: 0.05,  employer: 0.075, total: 0.125 } },
  { maxAge: 999, rates: { employee: 0.05,  employer: 0.05,  total: 0.10 } },
];

// OA/SA/MA allocation ratios by age (fraction of total contribution)
const ALLOC_BY_AGE: { maxAge: number; alloc: CPFAllocation }[] = [
  { maxAge: 35,  alloc: { oa: 0.6217, sa: 0.1621, ma: 0.2162 } },
  { maxAge: 45,  alloc: { oa: 0.5677, sa: 0.1891, ma: 0.2432 } },
  { maxAge: 50,  alloc: { oa: 0.5136, sa: 0.2162, ma: 0.2702 } },
  { maxAge: 55,  alloc: { oa: 0.4055, sa: 0.3108, ma: 0.2837 } },
  { maxAge: 60,  alloc: { oa: 0.3846, sa: 0.2308, ma: 0.3846 } },
  { maxAge: 65,  alloc: { oa: 0.2121, sa: 0.1212, ma: 0.6667 } },
  { maxAge: 999, alloc: { oa: 0.08,   sa: 0.08,   ma: 0.84   } },
];

export function getCPFRates(age: number): CPFRates {
  return (RATES_BY_AGE.find((r) => age <= r.maxAge) ?? RATES_BY_AGE[RATES_BY_AGE.length - 1]).rates;
}

export function getCPFAllocation(age: number): CPFAllocation {
  return (ALLOC_BY_AGE.find((r) => age <= r.maxAge) ?? ALLOC_BY_AGE[ALLOC_BY_AGE.length - 1]).alloc;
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
  grossMonthlySalary: number
): CPFMonthlyBreakdown {
  const rates = getCPFRates(age);
  const alloc = getCPFAllocation(age);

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
  monthlyVoluntaryTopup = 0
): { year: number; age: number; balance: number }[] {
  const SA_INTEREST = 0.04;
  const FRS_2025 = 213000;

  const points: { year: number; age: number; balance: number }[] = [];
  let balance = currentSA;

  for (let y = 0; y <= retirementAge - age; y++) {
    points.push({ year: y, age: age + y, balance: Math.round(balance) });

    const { toSA } = calculateCPFMonthly(age + y, monthlySalary);
    const annualSA = toSA * 12;
    const annualTopup = Math.min(monthlyVoluntaryTopup * 12, Math.max(0, FRS_2025 - balance));

    balance = balance * (1 + SA_INTEREST) + annualSA + annualTopup;
    balance = Math.min(balance, FRS_2025 * 1.5); // rough ERS cap
  }

  return points;
}
