// Rebalance calendar: compare current vs target allocation, generate buy/sell orders
//
// NOTE: Current portfolio is expressed as broad category percentages (stocks/funds/cash/options),
// not individual ticker positions. Drift scores and action amounts are approximations based on
// spreading each category evenly across holdings of that type. Use as a directional guide only.
import { STOCK_TIERS } from "./stocks";
import { PathKey } from "./retirement";

export interface HoldingPosition {
  ticker: string;
  currentPct: number;   // % of total portfolio
  targetPct: number;    // % from recommended tier
  currentValue: number; // $ value
  targetValue: number;  // $ value
  delta: number;        // difference in $
  action: "buy" | "sell" | "hold";
  actionAmount: number; // abs $
}

export interface RebalanceReport {
  totalPortfolioValue: number;
  driftScore: number;        // 0–100, higher = more off-target
  needsRebalance: boolean;
  positions: HoldingPosition[];
  buyTotal: number;
  sellTotal: number;
  summary: string;
}

export function buildRebalanceReport(
  pathKey: PathKey,
  currentPortfolio: { stocks: number; options: number; funds: number; cash: number },
  totalValue: number
): RebalanceReport {
  const tier = STOCK_TIERS.find((t) => t.pathKey === pathKey) ?? STOCK_TIERS[1];

  const positions: HoldingPosition[] = tier.holdings.map((holding) => {
    // Map asset types to current portfolio buckets
    let currentPct = 0;
    if (holding.type === "etf" || holding.type === "dividend") {
      currentPct = currentPortfolio.funds / tier.holdings.filter(
        (h) => h.type === "etf" || h.type === "dividend"
      ).length;
    } else if (holding.type === "growth" || holding.type === "mega_cap") {
      currentPct = currentPortfolio.stocks / tier.holdings.filter(
        (h) => h.type === "growth" || h.type === "mega_cap"
      ).length;
    } else if (holding.type === "options_strategy" || holding.type === "leveraged") {
      currentPct = currentPortfolio.options / tier.holdings.filter(
        (h) => h.type === "options_strategy" || h.type === "leveraged"
      ).length;
    } else {
      currentPct = currentPortfolio.cash;
    }

    const targetPct = holding.weight;
    const currentValue = Math.round((currentPct / 100) * totalValue);
    const targetValue = Math.round((targetPct / 100) * totalValue);
    const delta = targetValue - currentValue;
    const action: "buy" | "sell" | "hold" =
      Math.abs(delta) < totalValue * 0.02 ? "hold" : delta > 0 ? "buy" : "sell";

    return {
      ticker: holding.ticker,
      currentPct: Math.round(currentPct * 10) / 10,
      targetPct,
      currentValue,
      targetValue,
      delta,
      action,
      actionAmount: Math.abs(delta),
    };
  });

  const buyTotal = positions.filter((p) => p.action === "buy").reduce((s, p) => s + p.actionAmount, 0);
  const sellTotal = positions.filter((p) => p.action === "sell").reduce((s, p) => s + p.actionAmount, 0);

  const driftScore = Math.min(
    100,
    Math.round(
      positions.reduce((s, p) => s + Math.abs(p.currentPct - p.targetPct), 0) * 2
    )
  );
  const needsRebalance = driftScore > 15;

  const summary = needsRebalance
    ? `偏离度 ${driftScore}% — 建议执行 rebalance：卖出超配 $${Math.round(sellTotal / 1000)}k，买入低配 $${Math.round(buyTotal / 1000)}k`
    : `偏离度 ${driftScore}% — 组合在阈值内，无需操作，继续定期定额`;

  return { totalPortfolioValue: totalValue, driftScore, needsRebalance, positions, buyTotal, sellTotal, summary };
}
