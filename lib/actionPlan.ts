// Monthly action plan: concrete steps to take this month
import { STOCK_TIERS } from "./stocks";
import { PathKey } from "./retirement";

export interface AccountAction {
  account: string;
  amount: number;
  note: string;
  priority: number;
}

export interface BuyAction {
  ticker: string;
  dollarAmount: number;
  shares?: number;    // approximate, based on rough price
  reasoning: string;
}

export interface MonthlyActionPlan {
  monthlySavings: number;
  accounts: AccountAction[];
  buys: BuyAction[];
  checkIn: string[];
  nextMilestone: { label: string; amount: number; remaining: number; monthsAway: number } | null;
}

// Reference prices for approximate share count display ONLY — NOT real-time.
// These are illustrative snapshots and will drift from market prices.
// Always verify current price in your brokerage before placing orders.
const ROUGH_PRICES: Record<string, number> = {
  // Ireland-domiciled ETFs (Singapore-tax-efficient via IBKR)
  CSPX: 580, VWRA: 115, IWDA: 95, EIMI: 38, IGLO: 25,
  // US-listed ETFs (accessible via IBKR, note 30% US dividend withholding)
  VTI: 250, VXUS: 60, BND: 73, SCHD: 80, QQQ: 490,
  // Individual stocks
  MSFT: 420, GOOGL: 170, AMZN: 195,
  NVDA: 880, META: 510, TSLA: 220,
  SOXX: 215, CRWD: 300, AMD: 155,
  PLTR: 24, APP: 80, TQQQ: 55, MSTR: 150,
  // SG stocks / REITs
  "ES3": 3.50,   // STI ETF (SGX)
  "CLR": 0.30,   // CapitaLand Integrated Commercial Trust
};

export function buildActionPlan(
  pathKey: PathKey,
  monthlySavings: number,
  monthlySalary: number,
  currentAssets: number,
  milestoneAmount: number,
  milestoneLabel: string,
  taxMonthlySavings: AccountAction[]
): MonthlyActionPlan {
  const tier = STOCK_TIERS.find((t) => t.pathKey === pathKey) ?? STOCK_TIERS[1];

  // Accounts (from tax strategy, simplified here)
  const accounts: AccountAction[] = taxMonthlySavings.length > 0
    ? taxMonthlySavings
    : [
        { account: "CPF SA 充值（RSTU）", amount: Math.round(monthlySavings * 0.3), note: "4% 保证利率 + 最多 $8,000/年税务减免，优先填满", priority: 1 },
        { account: "SRS 账户", amount: Math.round(monthlySavings * 0.4), note: "全额抵税，退休提取仅 50% 应税，存满年限 $15,300", priority: 2 },
        { account: "IBKR 券商账户", amount: Math.round(monthlySavings * 0.3), note: "超出税优账户上限后投入，优选爱尔兰注册 ETF", priority: 3 },
      ];

  // Allocate monthly savings to holdings
  const investableAmount = monthlySavings;
  const buys: BuyAction[] = tier.holdings
    .filter((h) => h.ticker !== "CASH")
    .map((h) => {
      const dollarAmount = Math.round((h.weight / 100) * investableAmount);
      const price = ROUGH_PRICES[h.ticker];
      const shares = price ? Math.floor(dollarAmount / price) : undefined;
      return {
        ticker: h.ticker,
        dollarAmount,
        shares,
        reasoning: h.why.slice(0, 60) + "…",
      };
    })
    .filter((b) => b.dollarAmount >= 10);

  // Monthly check-in items
  const checkIn = [
    `确认 SRS / CPF SA 本月已转账 ${accounts[0] ? `$${accounts[0].amount.toLocaleString()}` : "按计划"}`,
    "查看 IBKR 持仓是否偏离目标权重 >5%（如有，下月 rebalance）",
    "本月盈余资金存入高息储蓄账户（如 MariBank / SingSaver 活期）等候机会",
    tier.rebalanceFreq === "每季度" || tier.rebalanceFreq.includes("季") ? "本季末进行一次完整 rebalance" : "年底进行 rebalance",
    "年末前确认 SRS 是否存满年限额（$15,300），12 月 31 日截止",
  ];

  const remaining = Math.max(milestoneAmount - currentAssets, 0);
  const monthsAway = monthlySavings > 0 ? Math.ceil(remaining / monthlySavings) : null;

  return {
    monthlySavings,
    accounts,
    buys,
    checkIn,
    nextMilestone: remaining > 0 && monthsAway
      ? { label: milestoneLabel, amount: milestoneAmount, remaining, monthsAway }
      : null,
  };
}
