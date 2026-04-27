// Inflation adjustment utilities

export const DEFAULT_INFLATION = 0.03; // 3% annual

/** Convert a future nominal amount to today's real purchasing power */
export function toRealValue(nominalFuture: number, years: number, inflation = DEFAULT_INFLATION): number {
  return nominalFuture / Math.pow(1 + inflation, years);
}

/** Convert today's real amount to future nominal (how much you actually need) */
export function toNominalValue(realToday: number, years: number, inflation = DEFAULT_INFLATION): number {
  return realToday * Math.pow(1 + inflation, years);
}

/** Inflation-adjusted monthly income target at retirement */
export function inflationAdjustedIncome(
  monthlyIncomeToday: number,
  years: number,
  inflation = DEFAULT_INFLATION
): number {
  return monthlyIncomeToday * Math.pow(1 + inflation, years);
}

/** Inflation-adjusted nest egg target */
export function inflationAdjustedNestEgg(
  monthlyIncomeToday: number,
  years: number,
  swr: number,
  inflation = DEFAULT_INFLATION
): number {
  const nominalIncome = inflationAdjustedIncome(monthlyIncomeToday, years, inflation);
  return (nominalIncome * 12) / swr;
}
