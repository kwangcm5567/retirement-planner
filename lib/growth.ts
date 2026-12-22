/** Future value with monthly contributions that step up once a year. */
export function futureValue(
  pv: number, monthlyRate: number, months: number, contribution: number, annualGrowth = 0
): number {
  let balance = pv;
  let c = contribution;
  for (let done = 0; done < months; done += 12) {
    const n = Math.min(12, months - done);
    const g = Math.pow(1 + monthlyRate, n);
    balance = balance * g + (monthlyRate === 0 ? c * n : (c * (g - 1)) / monthlyRate);
    c *= 1 + annualGrowth;
  }
  return balance;
}
