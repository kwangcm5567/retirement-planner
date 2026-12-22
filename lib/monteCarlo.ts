// Monte Carlo simulation: 1000 paths with log-normal annual returns
// Each path uses historical volatility for the asset mix

export interface MonteCarloParams {
  currentAssets: number;
  monthlyContribution: number;
  contributionGrowth?: number;
  annualReturn: number;   // mean (e.g. 0.09)
  annualVolatility: number; // std dev (e.g. 0.15)
  years: number;
  targetNestEgg: number;
  simCount?: number;
}

export interface MonteCarloResult {
  successRate: number;          // 0–1
  p10: number;                  // 10th percentile final value
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  yearlyP10: number[];
  yearlyP50: number[];
  yearlyP90: number[];
  worstCase: number;
  bestCase: number;
}

// Volatility by path (annualized std dev based on historical data)
export const PATH_VOLATILITY: Record<string, number> = {
  conservative:   0.08,
  moderate:       0.14,
  aggressive:     0.22,
  veryAggressive: 0.35,
};

// Simple LCG pseudo-random (no external dep needed)
function lcgRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 4294967296;
  };
}

// Box-Muller transform → standard normal
function boxMuller(rand: () => number): number {
  const u = Math.max(rand(), 1e-10);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// ─── Drawdown simulation ──────────────────────────────────────────────────────

export interface DrawdownParams {
  nestEgg: number;
  monthlyWithdrawal: number;
  annualReturn: number;
  annualVolatility: number;
  years: number;          // retirement duration to simulate
  crashYear?: number;     // optional: force a crash at this year (1-indexed)
  crashMagnitude?: number;// 0–1 fraction lost (e.g. 0.4 = 40% loss)
  simCount?: number;
}

export interface DrawdownResult {
  survivalRate: number;       // fraction of sims where money lasts 'years'
  medianDepleteYear: number | null; // median year money runs out (null = most survive)
  p10BalanceAtEnd: number;    // 10th pct balance at year=years
  p50BalanceAtEnd: number;
  yearlyP10: number[];
  yearlyP50: number[];
  yearlyP90: number[];
}

export function runDrawdown(params: DrawdownParams): DrawdownResult {
  const {
    nestEgg, monthlyWithdrawal, annualReturn, annualVolatility,
    years, crashYear, crashMagnitude = 0, simCount = 1000,
  } = params;

  const annualWithdrawal = monthlyWithdrawal * 12;
  const rand = lcgRandom(99);
  const mu = Math.log(1 + annualReturn) - 0.5 * annualVolatility ** 2;
  const sigma = annualVolatility;

  const finals: number[] = [];
  const depleteYears: number[] = [];
  const yearlyBuckets: number[][] = Array.from({ length: years + 1 }, () => []);

  for (let sim = 0; sim < simCount; sim++) {
    let balance = nestEgg;
    yearlyBuckets[0].push(balance);
    let depleted = false;

    for (let y = 1; y <= years; y++) {
      if (crashYear && y === crashYear) {
        balance *= (1 - crashMagnitude);
      }
      const z = boxMuller(rand);
      const ret = Math.exp(mu + sigma * z) - 1;
      balance = balance * (1 + ret) - annualWithdrawal;

      if (balance <= 0) {
        balance = 0;
        if (!depleted) { depleted = true; depleteYears.push(y); }
      }
      yearlyBuckets[y].push(balance);
    }
    finals.push(balance);
    if (!depleted) depleteYears.push(years + 1); // survived
  }

  finals.sort((a, b) => a - b);
  const survivors = finals.filter((v) => v > 0).length;

  function pctile(sorted: number[], p: number) {
    return sorted[Math.floor(p * (sorted.length - 1))];
  }

  const depleteSorted = [...depleteYears].sort((a, b) => a - b);
  const medianDepleteYear = pctile(depleteSorted, 0.5);

  const yearlyP10: number[] = [];
  const yearlyP50: number[] = [];
  const yearlyP90: number[] = [];
  for (let y = 0; y <= years; y++) {
    const sorted = [...yearlyBuckets[y]].sort((a, b) => a - b);
    yearlyP10.push(Math.round(pctile(sorted, 0.1)));
    yearlyP50.push(Math.round(pctile(sorted, 0.5)));
    yearlyP90.push(Math.round(pctile(sorted, 0.9)));
  }

  return {
    survivalRate: survivors / simCount,
    medianDepleteYear: medianDepleteYear <= years ? medianDepleteYear : null,
    p10BalanceAtEnd: Math.round(pctile(finals, 0.1)),
    p50BalanceAtEnd: Math.round(pctile(finals, 0.5)),
    yearlyP10, yearlyP50, yearlyP90,
  };
}

export function runMonteCarlo(params: MonteCarloParams): MonteCarloResult {
  const {
    currentAssets,
    monthlyContribution,
    contributionGrowth = 0,
    annualReturn,
    annualVolatility,
    years,
    targetNestEgg,
    simCount = 1000,
  } = params;

  if (years <= 0) {
    const hit = currentAssets >= targetNestEgg ? 1 : 0;
    const val = currentAssets;
    return {
      successRate: hit,
      p10: val, p25: val, p50: val, p75: val, p90: val,
      yearlyP10: [val], yearlyP50: [val], yearlyP90: [val],
      worstCase: val, bestCase: val,
    };
  }

  const rand = lcgRandom(42);
  // log-normal parameters
  const mu = Math.log(1 + annualReturn) - 0.5 * annualVolatility ** 2;
  const sigma = annualVolatility;

  const finals: number[] = [];
  const yearlyBuckets: number[][] = Array.from({ length: years + 1 }, () => []);

  for (let sim = 0; sim < simCount; sim++) {
    let portfolio = currentAssets;
    yearlyBuckets[0].push(portfolio);
    for (let y = 1; y <= years; y++) {
      // Annual return sampled from log-normal
      const z = boxMuller(rand);
      const annReturn = Math.exp(mu + sigma * z) - 1;

      // Grow existing portfolio by annual return
      portfolio *= (1 + annReturn);

      // Monthly contributions compound throughout the year using exact FV-of-annuity formula.
      // Monthly rate derived from annual: r = (1+annReturn)^(1/12) - 1
      // FV of 12 end-of-month contributions = C * ((1+r)^12 - 1) / r = C * annReturn / r
      const mr = Math.pow(1 + annReturn, 1 / 12) - 1;
      const contribution = monthlyContribution * Math.pow(1 + contributionGrowth, y - 1);
      const contribFV = mr > 1e-10
        ? contribution * annReturn / mr
        : contribution * 12;

      portfolio += contribFV;
      portfolio = Math.max(portfolio, 0);
      yearlyBuckets[y].push(portfolio);
    }
    finals.push(portfolio);
  }

  finals.sort((a, b) => a - b);

  function pctile(sorted: number[], p: number) {
    const idx = Math.floor(p * (sorted.length - 1));
    return sorted[idx];
  }

  const yearlyP10: number[] = [];
  const yearlyP50: number[] = [];
  const yearlyP90: number[] = [];
  for (let y = 0; y <= years; y++) {
    const sorted = [...yearlyBuckets[y]].sort((a, b) => a - b);
    yearlyP10.push(Math.round(pctile(sorted, 0.1)));
    yearlyP50.push(Math.round(pctile(sorted, 0.5)));
    yearlyP90.push(Math.round(pctile(sorted, 0.9)));
  }

  const successRate = finals.filter((v) => v >= targetNestEgg).length / simCount;

  return {
    successRate,
    p10: Math.round(pctile(finals, 0.1)),
    p25: Math.round(pctile(finals, 0.25)),
    p50: Math.round(pctile(finals, 0.5)),
    p75: Math.round(pctile(finals, 0.75)),
    p90: Math.round(pctile(finals, 0.9)),
    yearlyP10,
    yearlyP50,
    yearlyP90,
    worstCase: Math.round(finals[0]),
    bestCase: Math.round(finals[finals.length - 1]),
  };
}
