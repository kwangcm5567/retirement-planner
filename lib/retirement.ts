import { calculateCPFMonthly } from "./cpf";
import { inflationAdjustedIncome } from "./inflation";

export const PATHS = [
  {
    key: "conservative",
    label: "保守",
    annualReturn: 0.06,
    color: "#60a5fa",
    description: "指数基金为主（VOO/SPY）+ 债券",
    examples: "70% SPY/VOO · 30% BND",
    risk: "低",
    riskMin: 0.08,
    riskMax: 0.35,
  },
  {
    key: "moderate",
    label: "稳健",
    annualReturn: 0.09,
    color: "#34d399",
    description: "成长型指数 + 精选个股",
    examples: "50% QQQ · 30% VTI · 20% 成长股",
    risk: "中",
    riskMin: 0.35,
    riskMax: 0.58,
  },
  {
    key: "aggressive",
    label: "激进",
    annualReturn: 0.13,
    color: "#fbbf24",
    description: "主动选股，集中持仓",
    examples: "个股主导，科技 / 小市值成长",
    risk: "高",
    riskMin: 0.55,
    riskMax: 0.82,
  },
  {
    key: "veryAggressive",
    label: "极激进",
    annualReturn: 0.18,
    color: "#f87171",
    description: "高集中持仓 / 杠杆 / 期权策略",
    examples: "单股集中 · TQQQ · 期权 Theta",
    risk: "极高",
    riskMin: 0.78,
    riskMax: 1.0,
  },
] as const;

export type PathKey = (typeof PATHS)[number]["key"];

// ─── Inputs ───────────────────────────────────────────────────────────────────

export interface Portfolio {
  stocks: number;  // % individual stocks (non-index)
  options: number; // % options / derivatives / warrants
  funds: number;   // % ETFs / index funds
  cash: number;    // % cash / bonds / savings
}

export interface RetirementInputs {
  currentAge: number;
  retirementAge: number;
  currentAssets: number;
  monthlyPassiveIncome: number;
  monthlySalary: number;       // 0 = not provided
  portfolio: Portfolio;        // all-zero = not provided
  propertyValue?: number;      // current market value of property (optional)
  propertyLoan?: number;       // outstanding mortgage balance (optional)
  isForeigner?: boolean;       // affects SRS contribution limit
}

// ─── Salary analysis ──────────────────────────────────────────────────────────

export type SalaryVerdict =
  | "impossible"
  | "extreme"
  | "very_hard"
  | "hard"
  | "manageable"
  | "easy"
  | "free";

export interface SalaryBreakdown {
  // savingsRate is relative to take-home pay (after CPF employee deduction)
  savingsRate: number;
  monthlyLeftover: number;  // take-home - monthlySavingsNeeded
  takeHome: number;         // gross salary minus employee CPF contribution
  verdict: SalaryVerdict;
}

const verdictMeta: Record<SalaryVerdict, { label: string; color: string; bg: string }> = {
  impossible: { label: "无法实现", color: "text-red-400", bg: "bg-red-900/20 border-red-800" },
  extreme:    { label: "极度压榨", color: "text-orange-400", bg: "bg-orange-900/20 border-orange-800" },
  very_hard:  { label: "非常吃力", color: "text-yellow-400", bg: "bg-yellow-900/20 border-yellow-800" },
  hard:       { label: "压力较大", color: "text-yellow-300", bg: "bg-yellow-900/10 border-yellow-900" },
  manageable: { label: "可以实现", color: "text-green-400", bg: "bg-green-900/20 border-green-800" },
  easy:       { label: "比较轻松", color: "text-emerald-400", bg: "bg-emerald-900/20 border-emerald-800" },
  free:       { label: "资产已达标", color: "text-purple-400", bg: "bg-purple-900/20 border-purple-800" },
};

export function getSalaryMeta(v: SalaryVerdict) {
  return verdictMeta[v];
}

// Savings rate and leftover are computed against take-home (after CPF), not gross salary.
// This reflects what the user actually has available to invest each month.
function calcSalaryBreakdown(
  monthlySavingsNeeded: number,
  monthlySalary: number,
  age: number
): SalaryBreakdown | undefined {
  if (monthlySalary <= 0) return undefined;
  const { takeHome } = calculateCPFMonthly(age, monthlySalary);

  if (monthlySavingsNeeded === 0) {
    return { savingsRate: 0, monthlyLeftover: takeHome, takeHome, verdict: "free" };
  }
  const savingsRate = monthlySavingsNeeded / takeHome;
  const monthlyLeftover = takeHome - monthlySavingsNeeded;
  let verdict: SalaryVerdict;
  if (savingsRate > 1) verdict = "impossible";
  else if (savingsRate > 0.8) verdict = "extreme";
  else if (savingsRate > 0.6) verdict = "very_hard";
  else if (savingsRate > 0.4) verdict = "hard";
  else if (savingsRate > 0.2) verdict = "manageable";
  else verdict = "easy";
  return { savingsRate, monthlyLeftover, takeHome, verdict };
}

// ─── Portfolio assessment ─────────────────────────────────────────────────────

// Risk weight per asset class (0 = safest, 1 = most volatile)
const RISK_WEIGHTS = { cash: 0.05, funds: 0.28, stocks: 0.65, options: 0.95 };

export type AlignmentScore = "too_conservative" | "aligned" | "too_aggressive";

export interface PortfolioAlignment {
  pathKey: PathKey;
  score: AlignmentScore;
  advice: string;
}

export interface PortfolioAssessment {
  riskScore: number;          // 0–1 weighted average
  riskLabel: string;
  composition: Portfolio;     // normalized to sum=100
  alignments: PortfolioAlignment[];
  topAdvice: string[];        // 2-3 highest-priority action items
}

function buildAdvice(
  score: AlignmentScore,
  portfolio: Portfolio,
  pathLabel: string
): string {
  if (score === "aligned") return `与${pathLabel}路径匹配良好`;
  if (score === "too_conservative") {
    if (portfolio.cash > 30)
      return `现金/债券比例过高 (${portfolio.cash.toFixed(0)}%)，建议转入指数基金`;
    return `整体配置偏保守，可增加成长股权重以匹配${pathLabel}路径`;
  }
  // too_aggressive
  if (portfolio.options > 20)
    return `期权仓位过重 (${portfolio.options.toFixed(0)}%)，建议控制在 10–15% 以下`;
  if (portfolio.stocks > 70)
    return `单股集中度高 (${portfolio.stocks.toFixed(0)}%)，可分散至指数基金降低尾部风险`;
  return `整体风险偏高，可适当增加 ETF 以匹配${pathLabel}路径`;
}

function assessPortfolio(p: Portfolio): PortfolioAssessment {
  const sum = p.stocks + p.options + p.funds + p.cash;
  const comp: Portfolio =
    sum > 0
      ? {
          stocks: (p.stocks / sum) * 100,
          options: (p.options / sum) * 100,
          funds: (p.funds / sum) * 100,
          cash: (p.cash / sum) * 100,
        }
      : p;

  const riskScore =
    (comp.cash * RISK_WEIGHTS.cash +
      comp.funds * RISK_WEIGHTS.funds +
      comp.stocks * RISK_WEIGHTS.stocks +
      comp.options * RISK_WEIGHTS.options) /
    100;

  let riskLabel: string;
  if (riskScore < 0.2) riskLabel = "极保守";
  else if (riskScore < 0.4) riskLabel = "保守";
  else if (riskScore < 0.6) riskLabel = "中等";
  else if (riskScore < 0.8) riskLabel = "激进";
  else riskLabel = "极激进";

  const alignments: PortfolioAlignment[] = PATHS.map((path) => {
    let score: AlignmentScore;
    if (riskScore < path.riskMin) score = "too_conservative";
    else if (riskScore > path.riskMax) score = "too_aggressive";
    else score = "aligned";
    return {
      pathKey: path.key,
      score,
      advice: buildAdvice(score, comp, path.label),
    };
  });

  // derive top action items regardless of path
  const topAdvice: string[] = [];
  if (comp.options > 20)
    topAdvice.push(`期权仓位 ${comp.options.toFixed(0)}% 过高，单次到期可全损，建议降至 10–15%`);
  if (comp.cash > 35)
    topAdvice.push(`现金比例 ${comp.cash.toFixed(0)}% 超高，通胀每年侵蚀约 3%，建议配置指数基金`);
  if (comp.stocks > 70 && comp.funds < 10)
    topAdvice.push(`个股集中度高且无指数对冲，建议至少 20% 配置宽基 ETF（VTI/QQQ）`);
  if (comp.funds > 80 && comp.options === 0 && comp.stocks < 10)
    topAdvice.push(`组合过于保守，若目标是提前退休，可增加成长股或小市值因子敞口`);
  if (topAdvice.length === 0)
    topAdvice.push("当前持仓结构均衡，继续按计划定投并定期 rebalance");

  return { riskScore, riskLabel, composition: comp, alignments, topAdvice };
}

// ─── Path result ──────────────────────────────────────────────────────────────

export interface PathResult {
  key: PathKey;
  label: string;
  annualReturn: number;
  color: string;
  description: string;
  examples: string;
  risk: string;
  monthlySavingsNeeded: number;
  annualIncomeNeeded30pct: number;
  annualIncomeNeeded40pct: number;
  annualIncomeNeeded50pct: number;
  feasible: boolean;
  salaryBreakdown?: SalaryBreakdown;
  portfolioAlignment?: PortfolioAlignment;
  yearlyProjection: { age: number; assets: number }[];
}

export interface RetirementResult {
  targetNestEgg: number;      // inflation-adjusted nominal amount needed at retirement
  yearsToRetirement: number;
  paths: PathResult[];
  portfolioAssessment?: PortfolioAssessment;
  recommendedPathKey?: PathKey;
  propertyEquity: number;     // net property equity factored into calculation
}

// ─── Math helpers ─────────────────────────────────────────────────────────────

function futureValueWithContributions(
  pv: number,
  monthlyRate: number,
  months: number,
  monthlyContribution: number
): number {
  if (monthlyRate === 0) return pv + monthlyContribution * months;
  const growth = Math.pow(1 + monthlyRate, months);
  return pv * growth + monthlyContribution * ((growth - 1) / monthlyRate);
}

function requiredMonthlyContribution(
  pv: number,
  fv: number,
  monthlyRate: number,
  months: number
): number {
  if (months <= 0) return 0;
  if (monthlyRate === 0) return Math.max(0, (fv - pv) / months);
  const growth = Math.pow(1 + monthlyRate, months);
  const pvFuture = pv * growth;
  if (pvFuture >= fv) return 0;
  return ((fv - pvFuture) * monthlyRate) / (growth - 1);
}

// ─── Main calculate ───────────────────────────────────────────────────────────

export function calculate(inputs: RetirementInputs): RetirementResult {
  const {
    currentAge,
    retirementAge,
    currentAssets,
    monthlyPassiveIncome,
    monthlySalary,
    portfolio,
    propertyValue,
    propertyLoan,
  } = inputs;

  // Factor in property net equity as part of starting asset base
  const propertyEquity = Math.max(0, (propertyValue ?? 0) - (propertyLoan ?? 0));
  const effectiveAssets = currentAssets + propertyEquity;

  const yearsToRetirement = Math.max(retirementAge - currentAge, 0);
  const months = yearsToRetirement * 12;

  // Target nest egg must maintain today's purchasing power at retirement.
  // Inflate monthly income to future nominal, then apply 4% SWR.
  const nominalMonthlyAtRetirement = inflationAdjustedIncome(monthlyPassiveIncome, yearsToRetirement);
  const targetNestEgg = Math.round((nominalMonthlyAtRetirement * 12) / 0.04);

  const portfolioProvided =
    portfolio.stocks + portfolio.options + portfolio.funds + portfolio.cash > 0;
  const assessment = portfolioProvided ? assessPortfolio(portfolio) : undefined;

  let recommendedPathKey: PathKey | undefined;

  const paths: PathResult[] = PATHS.map((path) => {
    const monthlyRate = path.annualReturn / 12;
    const monthlySavingsNeeded = requiredMonthlyContribution(
      effectiveAssets,
      targetNestEgg,
      monthlyRate,
      months
    );

    const annualSavings = monthlySavingsNeeded * 12;
    const annualIncomeNeeded30pct = annualSavings / 0.3;
    const annualIncomeNeeded40pct = annualSavings / 0.4;
    const annualIncomeNeeded50pct = annualSavings / 0.5;

    const yearlyProjection: { age: number; assets: number }[] = [];
    for (let y = 0; y <= yearsToRetirement; y++) {
      const assets = futureValueWithContributions(
        effectiveAssets,
        monthlyRate,
        y * 12,
        monthlySavingsNeeded
      );
      yearlyProjection.push({ age: currentAge + y, assets: Math.round(assets) });
    }

    // Compute salary breakdown against take-home (after CPF), not gross
    const salaryBreakdown =
      monthlySalary > 0
        ? calcSalaryBreakdown(monthlySavingsNeeded, monthlySalary, currentAge)
        : undefined;

    // Feasible: savings amount is non-negative and (if salary provided) doesn't exceed take-home
    const feasible =
      monthlySavingsNeeded >= 0 &&
      (monthlySalary === 0 || salaryBreakdown?.verdict !== "impossible");

    const portfolioAlignment = assessment?.alignments.find((a) => a.pathKey === path.key);

    return {
      key: path.key,
      label: path.label,
      annualReturn: path.annualReturn,
      color: path.color,
      description: path.description,
      examples: path.examples,
      risk: path.risk,
      monthlySavingsNeeded: Math.round(monthlySavingsNeeded),
      annualIncomeNeeded30pct: Math.round(annualIncomeNeeded30pct),
      annualIncomeNeeded40pct: Math.round(annualIncomeNeeded40pct),
      annualIncomeNeeded50pct: Math.round(annualIncomeNeeded50pct),
      feasible,
      salaryBreakdown,
      portfolioAlignment,
      yearlyProjection,
    };
  });

  // Pick recommended path: most feasible given salary (prefer manageable/easy)
  if (monthlySalary > 0) {
    const good = paths.filter(
      (p) =>
        p.salaryBreakdown &&
        ["easy", "manageable", "hard"].includes(p.salaryBreakdown.verdict)
    );
    if (good.length > 0) {
      // prefer the one closest to 40% take-home savings rate
      good.sort(
        (a, b) =>
          Math.abs((a.salaryBreakdown!.savingsRate) - 0.4) -
          Math.abs((b.salaryBreakdown!.savingsRate) - 0.4)
      );
      recommendedPathKey = good[0].key;
    }
  }

  return {
    targetNestEgg,
    yearsToRetirement,
    paths,
    portfolioAssessment: assessment,
    recommendedPathKey,
    propertyEquity,
  };
}

// ─── Achievable mode: given salary → find max passive income ─────────────────

export const SAVINGS_RATES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6] as const;

export interface AchievablePath {
  key: PathKey;
  label: string;
  color: string;
  annualReturn: number;
  risk: string;
  finalAssets: number;
  monthlyPassiveIncome: number;
  yearlyProjection: { age: number; assets: number }[];
}

export interface AchievableScenario {
  savingsRate: number;      // fraction of take-home pay (not gross salary)
  monthlySavings: number;   // absolute monthly savings amount
  monthlyLeftover: number;  // take-home - monthlySavings (actual life expenses budget)
  takeHome: number;         // gross salary minus employee CPF contribution
  paths: AchievablePath[];
}

export interface AchievableResult {
  yearsToRetirement: number;
  scenarios: AchievableScenario[];
  sweet: {
    savingsRate: number;
    monthlySavings: number;   // actual monthly savings amount
    monthlyLeftover: number;  // actual life expenses budget after savings
    takeHome: number;         // gross salary minus employee CPF
    path: AchievablePath;
    rationale: string;
  };
}

export function calculateAchievable(
  currentAge: number,
  retirementAge: number,
  currentAssets: number,
  monthlySalary: number,
  portfolio: Portfolio,
  propertyValue?: number,
  propertyLoan?: number
): AchievableResult {
  const years = Math.max(retirementAge - currentAge, 0);
  const months = years * 12;

  // Factor in property net equity
  const propertyEquity = Math.max(0, (propertyValue ?? 0) - (propertyLoan ?? 0));
  const effectiveAssets = currentAssets + propertyEquity;

  // CPF take-home: savings come from spendable income, not gross salary
  const { takeHome } = calculateCPFMonthly(currentAge, monthlySalary);

  const scenarios: AchievableScenario[] = SAVINGS_RATES.map((rate) => {
    // Apply savings rate to take-home, not gross salary
    const monthlySavings = Math.round(takeHome * rate);
    const monthlyLeftover = takeHome - monthlySavings;

    const paths: AchievablePath[] = PATHS.map((path) => {
      const monthlyRate = path.annualReturn / 12;
      const finalAssets = futureValueWithContributions(
        effectiveAssets,
        monthlyRate,
        months,
        monthlySavings
      );
      const monthlyPassiveIncome = Math.round((finalAssets * 0.04) / 12);

      const yearlyProjection = Array.from({ length: years + 1 }, (_, y) => ({
        age: currentAge + y,
        assets: Math.round(
          futureValueWithContributions(effectiveAssets, monthlyRate, y * 12, monthlySavings)
        ),
      }));

      return {
        key: path.key,
        label: path.label,
        color: path.color,
        annualReturn: path.annualReturn,
        risk: path.risk,
        finalAssets: Math.round(finalAssets),
        monthlyPassiveIncome,
        yearlyProjection,
      };
    });

    return { savingsRate: rate, monthlySavings, monthlyLeftover, takeHome, paths };
  });

  // Sweet spot: leave enough take-home to live on ($1,500 minimum), avoid veryAggressive unless necessary
  let bestScenario = scenarios[2]; // default 30%
  let bestPath = bestScenario.paths[2]; // default aggressive
  let bestIncome = 0;

  for (const scenario of scenarios) {
    if (scenario.monthlyLeftover < 1500) continue;
    for (const path of scenario.paths) {
      const preferenceBonus = path.key === "veryAggressive" ? 0.7 : 1.0;
      if (path.monthlyPassiveIncome * preferenceBonus > bestIncome) {
        bestIncome = path.monthlyPassiveIncome * preferenceBonus;
        bestScenario = scenario;
        bestPath = path;
      }
    }
  }

  const rationale = buildRationale(bestScenario, bestPath, monthlySalary, takeHome, years);

  return {
    yearsToRetirement: years,
    scenarios,
    sweet: {
      savingsRate: bestScenario.savingsRate,
      monthlySavings: bestScenario.monthlySavings,
      monthlyLeftover: bestScenario.monthlyLeftover,
      takeHome,
      path: bestPath,
      rationale,
    },
  };
}

function buildRationale(
  scenario: AchievableScenario,
  path: AchievablePath,
  grossSalary: number,
  takeHome: number,
  years: number
): string {
  const savePct = Math.round(scenario.savingsRate * 100);
  const cpfDeduction = grossSalary - takeHome;
  return (
    `税前月薪 ${fmt(grossSalary)}，扣 CPF 员工部分 ${fmt(cpfDeduction)} 后到手 ${fmt(takeHome)}，` +
    `每月存入 ${fmt(scenario.monthlySavings)}（到手工资的 ${savePct}%），` +
    `生活费 ${fmt(scenario.monthlyLeftover)}，` +
    `以「${path.label}」路径（${(path.annualReturn * 100).toFixed(0)}% 年化）` +
    `坚持 ${years} 年，` +
    `退休时资产 ${fmt(path.finalAssets)}，` +
    `4% SWR 产生月被动收入 ${fmt(path.monthlyPassiveIncome)}`
  );
}

// ─── Formatting ───────────────────────────────────────────────────────────────

export function fmt(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${Math.round(n).toLocaleString()}`;
}

export function pct(n: number): string {
  return `${(n * 100).toFixed(0)}%`;
}
