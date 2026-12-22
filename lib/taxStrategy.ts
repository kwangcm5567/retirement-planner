// Singapore tax-advantaged account strategy
// Priority: CPF Medisave top-up → CPF SA (RSTU) → SRS → Taxable brokerage
import { fmt } from "./retirement";
import { getBHS, getCPFRates, getFRS, OW_CEILING_MONTHLY } from "./cpf";

export interface AccountAllocation {
  name: string;
  type: "cpf_ma" | "cpf_sa" | "srs" | "taxable";
  monthlyContribution: number;
  annualLimit: number;
  taxBenefit: string;
  bestAssets: string;
  note: string;
}

export interface TaxStrategy {
  accounts: AccountAllocation[];
  totalMonthly: number;
  estimatedAnnualTaxSavings: number;
  effectiveSavingsRate: number;
  priority: string[];
  marginalBracket: string;
  chargeableIncome: number;
  annualCPFEmployee: number;
}

// 2025 Singapore limits
const LIMITS_2025 = {
  srs_citizen:    15300,  // Citizens & PRs
  srs_foreigner:  35700,  // Foreigners
  rstu_self:       8000,  // CPF SA top-up (RSTU) tax relief cap — self
  medisave_relief: 2730,  // Medisave top-up tax relief cap
};

// Singapore resident income tax (chargeable income, YA 2025)
function marginalBracket(annualIncome: number): { rate: number; label: string } {
  if (annualIncome <= 20000)  return { rate: 0,     label: "0%" };
  if (annualIncome <= 30000)  return { rate: 0.02,  label: "2%" };
  if (annualIncome <= 40000)  return { rate: 0.035, label: "3.5%" };
  if (annualIncome <= 80000)  return { rate: 0.07,  label: "7%" };
  if (annualIncome <= 120000) return { rate: 0.115, label: "11.5%" };
  if (annualIncome <= 160000) return { rate: 0.15,  label: "15%" };
  if (annualIncome <= 200000) return { rate: 0.18,  label: "18%" };
  if (annualIncome <= 240000) return { rate: 0.19,  label: "19%" };
  if (annualIncome <= 280000) return { rate: 0.195, label: "19.5%" };
  if (annualIncome <= 320000) return { rate: 0.20,  label: "20%" };
  return { rate: 0.22, label: "22%" };
}

// Approximate earned income relief (Singapore)
function earnedIncomeRelief(age: number): number {
  if (age >= 60) return 8000;
  if (age >= 55) return 6000;
  return 1000;
}

export function buildTaxStrategy(
  monthlySalary: number,
  monthlySavingsNeeded: number,
  age = 35,
  isForeigner = false
): TaxStrategy {
  const annualSalary = monthlySalary * 12;

  // Use getCPFRates from cpf.ts — single source of truth, avoids rate duplication
  const cpfRates = getCPFRates(age);
  const cpfMonthly = Math.round(Math.min(monthlySalary, OW_CEILING_MONTHLY) * cpfRates.employee);
  const annualCPF = cpfMonthly * 12;

  // Chargeable income = gross - CPF employee - earned income relief
  const chargeableIncome = Math.max(0, annualSalary - annualCPF - earnedIncomeRelief(age));
  const bracket = marginalBracket(chargeableIncome);

  const accounts: AccountAllocation[] = [];
  let remaining = monthlySavingsNeeded;

  // 1. Medisave top-up (CPF MA) — small amount, triple benefit: healthcare + interest + tax relief
  const maMonthly = Math.min(remaining, LIMITS_2025.medisave_relief / 12);
  if (remaining > 0 && annualSalary > 20000) {
    accounts.push({
      name: "CPF Medisave 自愿充值",
      type: "cpf_ma",
      monthlyContribution: Math.round(maMonthly),
      annualLimit: LIMITS_2025.medisave_relief,
      taxBenefit: `减少应税收入最多 $${LIMITS_2025.medisave_relief.toLocaleString()}/年，当前边际税率 ${bracket.label} 下年省税约 $${Math.round(LIMITS_2025.medisave_relief * bracket.rate).toLocaleString()}`,
      bestAssets: "Medisave 只能用于医疗支出，4% 保证利率",
      note: `充值至 Basic Healthcare Sum（BHS，今年 $${getBHS().toLocaleString()}）上限止。需要时可提取支付医院、手术、MediShield Life 保费`,
    });
    remaining -= maMonthly;
  }

  // 2. CPF SA top-up (RSTU) — 4% guaranteed + tax relief up to $8,000
  const saMonthly = Math.min(remaining, LIMITS_2025.rstu_self / 12);
  if (remaining > 0) {
    accounts.push({
      name: "CPF Special Account 充值（RSTU）",
      type: "cpf_sa",
      monthlyContribution: Math.round(saMonthly),
      annualLimit: LIMITS_2025.rstu_self,
      taxBenefit: `减少应税收入最多 $${LIMITS_2025.rstu_self.toLocaleString()}/年（自身），边际税率 ${bracket.label} 下年省税最多 $${Math.round(LIMITS_2025.rstu_self * bracket.rate).toLocaleString()}`,
      bestAssets: "SA 提供 4% p.a. 政府保证利率，无需选股，是风险最低的「无脑」复利账户",
      note: `充值上限为 Full Retirement Sum（FRS，今年 $${getFRS().toLocaleString()}）减去当前 SA 余额。55 岁后转入 Retirement Account（RA），可延伸到 Enhanced Retirement Sum（ERS）`,
    });
    remaining -= saMonthly;
  }

  // 3. SRS — dollar-for-dollar tax deduction, 50% withdrawal concession
  // Limit differs for citizens/PRs ($15,300) vs foreigners ($35,700)
  const srsLimit = annualSalary > 0
    ? (isForeigner ? LIMITS_2025.srs_foreigner : LIMITS_2025.srs_citizen)
    : 0;
  const srsMonthly = Math.min(remaining, srsLimit / 12);
  if (remaining > 0 && srsLimit > 0) {
    const annualSrsTax = Math.round(srsMonthly * 12 * bracket.rate * 0.5);
    const limitLabel = isForeigner
      ? `外籍人士年限 $${LIMITS_2025.srs_foreigner.toLocaleString()}`
      : `公民/PR 年限 $${LIMITS_2025.srs_citizen.toLocaleString()}`;
    accounts.push({
      name: "SRS（补充退休计划）",
      type: "srs",
      monthlyContribution: Math.round(srsMonthly),
      annualLimit: srsLimit,
      taxBenefit: `存入金额全额抵税，每存 $1 当年节税 $${bracket.rate.toFixed(2)}；退休后提取仅 50% 计入应税收入，等效税率减半。年省税估算 $${annualSrsTax.toLocaleString()}`,
      bestAssets: "VT / CSPX / STI ETF / SG REITs / 债券基金（在 SRS 内持有高成长资产，免税复利）",
      note: `${limitLabel}，外籍人士上限更高。62 岁（法定退休年龄）前提取须缴 5% 罚款+全额纳税。提前规划好投资期限`,
    });
    remaining -= srsMonthly;
  }

  // 4. Taxable brokerage (overflow) — Singapore has zero capital gains tax
  if (remaining > 50) {
    accounts.push({
      name: "普通经纪账户（Taxable Brokerage）",
      type: "taxable",
      monthlyContribution: Math.round(remaining),
      annualLimit: Infinity,
      taxBenefit: "新加坡无资本利得税（CGT = 0%）；本地股票/REITs 股息一般免税（一层税制）；外国股息按所得税率课税",
      bestAssets: "SG REITs / SG 蓝筹股（股息免税）· IBKR/Tiger Brokers 购买 CSPX/VWRA（爱尔兰注册 ETF，避开美国 30% 预扣税）",
      note: "持股超过 6 个月不代表免税——新加坡根本没有 CGT，随时卖出均无税。外国来源收入（如美股股息）可能被预扣税，优先选爱尔兰注册 ETF 降低漏税",
    });
  }

  const totalMonthly = accounts.reduce((s, a) => s + a.monthlyContribution, 0);

  // Tax savings = relief from MA + RSTU + SRS contributions
  const maAnnual = (accounts.find((a) => a.type === "cpf_ma")?.monthlyContribution ?? 0) * 12;
  const saAnnual = (accounts.find((a) => a.type === "cpf_sa")?.monthlyContribution ?? 0) * 12;
  const srsAnnual = (accounts.find((a) => a.type === "srs")?.monthlyContribution ?? 0) * 12;
  const estimatedAnnualTaxSavings = Math.round(
    (maAnnual + saAnnual + srsAnnual) * bracket.rate
  );

  const priority = [
    "① CPF Medisave 充值至 BHS — 医疗保障 + 4% 利率 + 最多 $2,730 税务减免",
    `② CPF SA 充值（RSTU）最多 $${LIMITS_2025.rstu_self.toLocaleString()} — 4% 保证回报 + 税务减免，适合保守底仓`,
    `③ SRS 存满 $${(isForeigner ? LIMITS_2025.srs_foreigner : LIMITS_2025.srs_citizen).toLocaleString()} — 全额抵税，退休提取仅 50% 应税，是最灵活的税务优化工具`,
    "④ 剩余资金 → 普通经纪账户，新加坡无 CGT，优选爱尔兰 ETF（CSPX/VWRA）规避美国预扣税",
  ];

  return {
    accounts,
    totalMonthly,
    estimatedAnnualTaxSavings,
    effectiveSavingsRate: monthlySalary > 0 ? totalMonthly / monthlySalary : 0,
    priority,
    marginalBracket: bracket.label,
    chargeableIncome,
    annualCPFEmployee: annualCPF,
  };
}
