// Coast FIRE: the point at which you can stop saving and let compound growth do the rest

export interface CoastFireResult {
  isAlreadyCoasting: boolean;
  coastAmount: number;      // assets needed TODAY to coast (no more contributions)
  currentAssets: number;
  gap: number;              // how much more needed to reach coast point (0 if already there)
  coastAge: number | null;  // age at which you'll hit coast amount (null = already there)
  yearsToCoast: number | null;
  projectionWithContrib: { age: number; assets: number }[];
  projectionCoastOnly: { age: number; assets: number }[];   // if you stopped saving today
}

function fv(pv: number, monthlyRate: number, months: number, contrib: number): number {
  if (monthlyRate === 0) return pv + contrib * months;
  const g = Math.pow(1 + monthlyRate, months);
  return pv * g + contrib * ((g - 1) / monthlyRate);
}

export function calculateCoastFire(
  currentAssets: number,
  targetNestEgg: number,
  annualReturn: number,
  currentAge: number,
  retirementAge: number,
  monthlyContribution: number
): CoastFireResult {
  const yearsTotal = Math.max(retirementAge - currentAge, 0);
  const monthlyRate = annualReturn / 12;

  // Coast amount = amount needed NOW so that at retirementAge, assets = targetNestEgg (no contributions)
  // targetNestEgg = coastAmount * (1 + annualReturn)^years
  const coastAmount = targetNestEgg / Math.pow(1 + annualReturn, yearsTotal);
  const gap = Math.max(coastAmount - currentAssets, 0);
  const isAlreadyCoasting = currentAssets >= coastAmount;

  // Find age when assets hit coastAmount (with contributions)
  let coastAge: number | null = null;
  let yearsToCoast: number | null = null;
  if (!isAlreadyCoasting && monthlyContribution > 0) {
    for (let m = 1; m <= yearsTotal * 12; m++) {
      const proj = fv(currentAssets, monthlyRate, m, monthlyContribution);
      if (proj >= coastAmount) {
        yearsToCoast = m / 12;
        coastAge = currentAge + yearsToCoast;
        break;
      }
    }
  }

  // Projection with contributions (full savings plan)
  const projectionWithContrib: { age: number; assets: number }[] = [];
  for (let y = 0; y <= yearsTotal; y++) {
    projectionWithContrib.push({
      age: currentAge + y,
      assets: Math.round(fv(currentAssets, monthlyRate, y * 12, monthlyContribution)),
    });
  }

  // Projection if you stopped saving today (coast only)
  const projectionCoastOnly: { age: number; assets: number }[] = [];
  for (let y = 0; y <= yearsTotal; y++) {
    projectionCoastOnly.push({
      age: currentAge + y,
      assets: Math.round(fv(currentAssets, monthlyRate, y * 12, 0)),
    });
  }

  return {
    isAlreadyCoasting,
    coastAmount: Math.round(coastAmount),
    currentAssets,
    gap: Math.round(gap),
    coastAge: coastAge ? Math.round(coastAge * 10) / 10 : null,
    yearsToCoast: yearsToCoast ? Math.round(yearsToCoast * 10) / 10 : null,
    projectionWithContrib,
    projectionCoastOnly,
  };
}
