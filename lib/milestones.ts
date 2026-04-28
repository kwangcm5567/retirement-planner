// Net worth milestone tracker: calculates when you'll hit key wealth levels
// and what each milestone unlocks in terms of optionality

export interface Milestone {
  amount: number;
  label: string;
  meaning: string;
  hitAge: number | null;   // null = not achievable in timeframe
  yearsFromNow: number | null;
}

const MILESTONE_DEFINITIONS = [
  { amount: 10_000,   label: "$10k — 应急基金", meaning: "3–6 个月生活费储备，停止依赖信用卡度过危机" },
  { amount: 50_000,   label: "$50k — 启动资本", meaning: "投资组合进入复利加速区，每年被动增长开始显著" },
  { amount: 100_000,  label: "$100k — 第一个十万", meaning: "Buffett 说的「第一个 $100k 是最难的」，之后复利开始发力" },
  { amount: 250_000,  label: "$250k — 稳健基础", meaning: "年化 10% 时每年被动增长约 $25k，开始覆盖部分生活成本" },
  { amount: 500_000,  label: "$500k — 半程目标", meaning: "年化 8% 时年增长 $40k，可以考虑 CoastFIRE（停止储蓄让其自然增长）" },
  { amount: 1_000_000, label: "$1M — 百万富翁", meaning: "4% SWR 下年被动收入 $40k，基本覆盖中低消费地区退休支出" },
  { amount: 1_500_000, label: "$1.5M — 舒适退休线", meaning: "月被动收入 $5,000，绝大多数城市可体面退休" },
  { amount: 2_000_000, label: "$2M — 财务自由", meaning: "月被动收入 $6,667，世界上大多数地方可自由生活" },
  { amount: 3_000_000, label: "$3M — Fat FIRE", meaning: "月被动收入 $10,000，全球任意城市舒适生活，含医疗和旅行预算" },
  { amount: 5_000_000, label: "$5M — 财富自由", meaning: "被动收入覆盖一切，财富可以跨代传承" },
];

export function calculateMilestones(
  currentAssets: number,
  currentAge: number,
  monthlyContribution: number,
  annualReturn: number,
  yearsToProject: number = 40
): Milestone[] {
  const monthlyRate = annualReturn / 12;

  function fvAt(months: number): number {
    if (monthlyRate === 0) return currentAssets + monthlyContribution * months;
    const g = Math.pow(1 + monthlyRate, months);
    return currentAssets * g + monthlyContribution * ((g - 1) / monthlyRate);
  }

  return MILESTONE_DEFINITIONS.map(({ amount, label, meaning }) => {
    if (currentAssets >= amount) {
      return { amount, label, meaning, hitAge: currentAge, yearsFromNow: 0 };
    }

    let hitAge: number | null = null;
    let yearsFromNow: number | null = null;
    const maxMonths = yearsToProject * 12;

    if (monthlyContribution === 0 && monthlyRate > 0 && currentAssets > 0) {
      // Analytical solution: currentAssets * (1+r)^m >= amount → m = log(amount/pv) / log(1+r)
      const m = Math.log(amount / currentAssets) / Math.log(1 + monthlyRate);
      if (m > 0 && m <= maxMonths) {
        const years = m / 12;
        hitAge = Math.round((currentAge + years) * 10) / 10;
        yearsFromNow = Math.round(years * 10) / 10;
      }
    } else {
      // Binary search for the first month where portfolio crosses the milestone (O(log n))
      let lo = 1, hi = maxMonths + 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (fvAt(mid) >= amount) hi = mid;
        else lo = mid + 1;
      }
      if (lo <= maxMonths && fvAt(lo) >= amount) {
        const years = lo / 12;
        hitAge = Math.round((currentAge + years) * 10) / 10;
        yearsFromNow = Math.round(years * 10) / 10;
      }
    }

    return { amount, label, meaning, hitAge, yearsFromNow };
  });
}
