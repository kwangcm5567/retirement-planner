// What-If scenario comparison
import { PATHS, PathKey } from "./retirement";
import { inflationAdjustedIncome } from "./inflation";
import { calculateCPFMonthly } from "./cpf";

export interface ScenarioParams {
  label: string;
  currentAge: number;
  retirementAge: number;
  currentAssets: number;
  monthlySalary: number;
  savingsRate: number;          // fraction of take-home pay (after CPF deduction)
  annualReturn: number;
  swr: number;
  targetMonthlyIncome?: number; // actual retirement income goal in today's dollars
}

export interface ScenarioResult {
  label: string;
  color: string;
  pathLabel: string;
  retirementAge: number;
  yearsToRetirement: number;
  targetNestEgg: number;
  finalAssets: number;
  monthlyPassiveIncome: number;
  monthlySavings: number;
  monthlyLeftover: number;      // take-home minus savings
  takeHome: number;             // gross salary minus employee CPF
  savingsRate: number;
  yearlyProjection: { age: number; assets: number }[];
  reachesTarget: boolean;
  shortfallOrSurplus: number;
}

function fv(pv: number, r: number, m: number, c: number): number {
  if (r === 0) return pv + c * m;
  const g = Math.pow(1 + r, m);
  return pv * g + c * ((g - 1) / r);
}

export function computeScenario(params: ScenarioParams, scenarioColor: string): ScenarioResult {
  const {
    label, currentAge, retirementAge, currentAssets,
    monthlySalary, savingsRate, annualReturn, swr, targetMonthlyIncome,
  } = params;

  const years = Math.max(retirementAge - currentAge, 0);
  const months = years * 12;
  const mr = annualReturn / 12;

  // Compute CPF take-home: savings come from spendable income, not gross salary
  const { takeHome } = calculateCPFMonthly(currentAge, monthlySalary);
  const monthlySavings = Math.round(takeHome * savingsRate);
  const monthlyLeftover = takeHome - monthlySavings;

  const finalAssets = Math.round(fv(currentAssets, mr, months, monthlySavings));
  const monthlyPassiveIncome = Math.round((finalAssets * swr) / 12);

  // Target: use explicit income goal (inflation-adjusted) or fallback to 70% of take-home
  const baseIncome = targetMonthlyIncome ?? (takeHome * 0.7);
  const nominalIncome = inflationAdjustedIncome(baseIncome, years);
  const targetNestEgg = Math.round((nominalIncome * 12) / swr);

  const yearlyProjection = Array.from({ length: years + 1 }, (_, y) => ({
    age: currentAge + y,
    assets: Math.round(fv(currentAssets, mr, y * 12, monthlySavings)),
  }));

  const path = PATHS.find((p) => Math.abs(p.annualReturn - annualReturn) < 0.01);
  return {
    label,
    color: scenarioColor,
    pathLabel: path?.label ?? "自定义",
    retirementAge,
    yearsToRetirement: years,
    targetNestEgg,
    finalAssets,
    monthlyPassiveIncome,
    monthlySavings,
    monthlyLeftover,
    takeHome,
    savingsRate,
    yearlyProjection,
    reachesTarget: finalAssets >= targetNestEgg,
    shortfallOrSurplus: finalAssets - targetNestEgg,
  };
}

export const PRESET_ADJUSTMENTS = [
  { id: "salary+1k",  label: "月薪 +$1k",    field: "monthlySalary", delta: 1000 },
  { id: "salary+3k",  label: "月薪 +$3k",    field: "monthlySalary", delta: 3000 },
  { id: "retire+2",   label: "晚退 2 年",     field: "retirementAge", delta: 2 },
  { id: "retire+5",   label: "晚退 5 年",     field: "retirementAge", delta: 5 },
  { id: "assets+50k", label: "资产 +$50k",   field: "currentAssets", delta: 50000 },
  { id: "save+10pct", label: "储蓄率 +10%",  field: "savingsRate", delta: 0.1 },
  { id: "aggressive", label: "换激进路径",    field: "annualReturn", value: 0.13 },
  { id: "moderate",   label: "换稳健路径",    field: "annualReturn", value: 0.09 },
] as const;
