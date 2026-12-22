import { DEFAULT_INFLATION } from "./inflation";

export interface RetirementPlan {
  assets: number;
  monthlySavings: number;
  annualReturn: number;
  salaryGrowth: number;
  yearsToRetirement: number;
}

export interface CashOutflow {
  fromMonth: number;
  toMonth: number; // exclusive
  monthly: number; // negative = money coming in
}

export interface PurchaseImpact {
  delayYears: number | null; // null = not recovered within 40 years
  assetsLost: number;        // shortfall at the originally planned retirement date
}

const MAX_DELAY_MONTHS = 40 * 12;

export function computePurchaseImpact(plan: RetirementPlan, outflows: CashOutflow[]): PurchaseImpact {
  const r = plan.annualReturn / 12;
  const retireMonth = plan.yearsToRetirement * 12;
  let baseline = plan.assets;
  let balance = plan.assets;
  let target = 0;
  let assetsLost = 0;

  for (let m = 0; m <= retireMonth + MAX_DELAY_MONTHS; m++) {
    if (m === retireMonth) {
      target = baseline;
      assetsLost = Math.round(baseline - balance);
    }
    if (m >= retireMonth) {
      // The same lifestyle costs more the later retirement starts
      const inflated = target * Math.pow(1 + DEFAULT_INFLATION, (m - retireMonth) / 12);
      if (balance >= inflated - 1) {
        return { delayYears: Math.round((m - retireMonth) / 1.2) / 10, assetsLost };
      }
    }
    const saving = plan.monthlySavings * Math.pow(1 + plan.salaryGrowth, Math.floor(m / 12));
    const cost = outflows.reduce((s, o) => s + (m >= o.fromMonth && m < o.toMonth ? o.monthly : 0), 0);
    baseline = baseline * (1 + r) + saving;
    balance = (balance - cost) * (1 + r) + saving;
  }
  return { delayYears: null, assetsLost };
}
