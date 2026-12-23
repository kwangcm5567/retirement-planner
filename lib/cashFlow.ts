import { calculateCPFMonthly, currentYear, getERS, getFRS } from "./cpf";

export interface MonthlyExpenses {
  rent: number;        // housing: rent or mortgage
  installments: number; // car loan, personal loan, credit card installments
  living: number;      // food, transport, utilities, subscriptions
}

export const DEFAULT_LIVING_COST = 1500;

/** What must be paid before anything can be saved. Blank living costs get a minimum. */
export function committedExpenses(e: MonthlyExpenses): number {
  return e.rent + e.installments + (e.living || DEFAULT_LIVING_COST);
}

export interface CashFlowResult {
  gross: number;
  cpfEmployee: number;
  cpfEmployer: number;
  cpfOA: number;
  cpfSA: number;
  cpfMA: number;
  takeHome: number;
  expenses: MonthlyExpenses;
  totalExpenses: number;
  availableForSavings: number;
  savingsCapacityRate: number; // fraction of takeHome
}

export function computeCashFlow(
  age: number,
  grossSalary: number,
  expenses: MonthlyExpenses
): CashFlowResult {
  const cpf = calculateCPFMonthly(age, grossSalary);
  const totalExpenses = expenses.rent + expenses.installments + expenses.living;
  const availableForSavings = Math.max(0, cpf.takeHome - totalExpenses);
  const savingsCapacityRate = cpf.takeHome > 0 ? availableForSavings / cpf.takeHome : 0;

  return {
    gross: grossSalary,
    cpfEmployee: cpf.employeeContrib,
    cpfEmployer: cpf.employerContrib,
    cpfOA: cpf.toOA,
    cpfSA: cpf.toSA,
    cpfMA: cpf.toMA,
    takeHome: cpf.takeHome,
    expenses,
    totalExpenses,
    availableForSavings,
    savingsCapacityRate,
  };
}

export interface CPFBalancePoint {
  age: number;
  year: number;
  oa: number;
  sa: number;
  ma: number;
  total: number;
}

// Project OA + SA + MA balances from currentAge to retirementAge
export function projectCPFBalances(
  currentOA: number,
  currentSA: number,
  currentMA: number,
  age: number,
  retirementAge: number,
  monthlySalary: number,
  monthlyVoluntarySA = 0,
  salaryGrowth = 0,
): CPFBalancePoint[] {
  const OA_RATE = 0.025;
  const SA_RATE = 0.04;
  const MA_RATE = 0.04;
  const year = currentYear();
  const FRS = getFRS(year);

  const points: CPFBalancePoint[] = [];
  let oa = currentOA;
  let sa = currentSA;
  let ma = currentMA;

  for (let y = 0; y <= retirementAge - age; y++) {
    points.push({
      age: age + y, year: y,
      oa: Math.round(oa), sa: Math.round(sa), ma: Math.round(ma),
      total: Math.round(oa + sa + ma),
    });

    const cpf = calculateCPFMonthly(age + y, monthlySalary * Math.pow(1 + salaryGrowth, y), year + y);
    const annualSATopup = Math.min(monthlyVoluntarySA * 12, Math.max(0, FRS - sa));

    oa = oa * (1 + OA_RATE) + cpf.toOA * 12;
    sa = Math.min(sa * (1 + SA_RATE) + cpf.toSA * 12 + annualSATopup, getERS(year));
    ma = ma * (1 + MA_RATE) + cpf.toMA * 12;
  }

  return points;
}
