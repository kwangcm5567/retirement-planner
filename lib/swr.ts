// Safe Withdrawal Rate sensitivity analysis
import { PATHS, PathKey } from "./retirement";

export const SWR_OPTIONS = [0.03, 0.035, 0.04, 0.045] as const;
export type SWRRate = (typeof SWR_OPTIONS)[number];

export interface SWRScenario {
  swr: SWRRate;
  label: string;
  description: string;
  requiredNestEgg: number;      // given monthly income
  impliedMonthlyIncome: number; // given a nest egg
  sustainabilityYears: number;  // rough years before depletion at 0% growth
  paths: {
    key: PathKey;
    label: string;
    color: string;
    monthlySavingsNeeded: number;
    yearsToTarget: number | null;
  }[];
}

const SWR_META: Record<SWRRate, { label: string; description: string }> = {
  0.03:  { label: "3%", description: "超保守 — 适合 30 年以上退休期，几乎零失败风险" },
  0.035: { label: "3.5%", description: "保守 — 学术研究推荐的提前退休标准" },
  0.04:  { label: "4%", description: "传统 4% 规则 — 基于 Trinity Study，30 年成功率 95%" },
  0.045: { label: "4.5%", description: "积极 — 组合收益率高时可用，风险相对更高" },
};

function fv(pv: number, r: number, m: number, c: number): number {
  if (r === 0) return pv + c * m;
  const g = Math.pow(1 + r, m);
  return pv * g + c * ((g - 1) / r);
}

function requiredMonthlyContrib(pv: number, target: number, r: number, months: number): number {
  if (months <= 0) return 0;
  if (r === 0) return Math.max(0, (target - pv) / months);
  const g = Math.pow(1 + r, months);
  const pvFuture = pv * g;
  if (pvFuture >= target) return 0;
  return ((target - pvFuture) * r) / (g - 1);
}

export function buildSWRSensitivity(
  monthlyPassiveIncome: number,
  currentAssets: number,
  currentAge: number,
  retirementAge: number
): SWRScenario[] {
  const years = Math.max(retirementAge - currentAge, 0);
  const months = years * 12;

  return SWR_OPTIONS.map((swr) => {
    const annualIncome = monthlyPassiveIncome * 12;
    const requiredNestEgg = annualIncome / swr;
    const impliedMonthlyIncome = Math.round((currentAssets * swr) / 12);

    // Rough sustainability: years before depletion at 4% average return
    const avgReturn = 0.04;
    let sustainabilityYears = 0;
    let balance = requiredNestEgg;
    const annualWithdrawal = annualIncome;
    while (balance > 0 && sustainabilityYears < 100) {
      balance = balance * (1 + avgReturn) - annualWithdrawal;
      sustainabilityYears++;
    }

    const paths = PATHS.map((path) => {
      const mr = path.annualReturn / 12;
      const monthlySavings = requiredMonthlyContrib(currentAssets, requiredNestEgg, mr, months);

      // Find years to target
      let yearsToTarget: number | null = null;
      if (currentAssets >= requiredNestEgg) {
        yearsToTarget = 0;
      } else {
        for (let m = 1; m <= 60 * 12; m++) {
          if (fv(currentAssets, mr, m, monthlySavings) >= requiredNestEgg) {
            yearsToTarget = Math.round((m / 12) * 10) / 10;
            break;
          }
        }
      }

      return {
        key: path.key,
        label: path.label,
        color: path.color,
        monthlySavingsNeeded: Math.round(monthlySavings),
        yearsToTarget,
      };
    });

    return {
      swr,
      ...SWR_META[swr],
      requiredNestEgg: Math.round(requiredNestEgg),
      impliedMonthlyIncome,
      sustainabilityYears,
      paths,
    };
  });
}
