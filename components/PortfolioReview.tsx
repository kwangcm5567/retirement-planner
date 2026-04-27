"use client";

import { PortfolioAssessment, AlignmentScore, PathKey, PATHS } from "@/lib/retirement";

const alignmentMeta: Record<AlignmentScore, { label: string; color: string; dot: string }> = {
  too_conservative: { label: "偏保守", color: "text-blue-400", dot: "bg-blue-400" },
  aligned:          { label: "匹配", color: "text-green-400", dot: "bg-green-400" },
  too_aggressive:   { label: "偏激进", color: "text-red-400", dot: "bg-red-400" },
};

const pathColors: Record<PathKey, string> = {
  conservative:   "#60a5fa",
  moderate:       "#34d399",
  aggressive:     "#fbbf24",
  veryAggressive: "#f87171",
};

interface BarSegmentProps {
  label: string;
  pct: number;
  color: string;
}

function BarSegment({ label, pct, color }: BarSegmentProps) {
  if (pct < 0.5) return null;
  return (
    <div
      className="flex items-center justify-center text-xs font-medium text-white overflow-hidden whitespace-nowrap"
      style={{ width: `${pct}%`, backgroundColor: color, minWidth: pct > 8 ? undefined : 0 }}
      title={`${label}: ${pct.toFixed(0)}%`}
    >
      {pct > 10 ? `${label} ${pct.toFixed(0)}%` : ""}
    </div>
  );
}

export default function PortfolioReview({ assessment }: { assessment: PortfolioAssessment }) {
  const { composition: c, riskScore, riskLabel, alignments, topAdvice } = assessment;

  // risk score meter (0-1 → 0-100%)
  const riskPct = Math.round(riskScore * 100);

  const riskColor =
    riskScore < 0.3
      ? "#60a5fa"
      : riskScore < 0.55
      ? "#34d399"
      : riskScore < 0.78
      ? "#fbbf24"
      : "#f87171";

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <h2 className="text-lg font-semibold text-white">持仓组合分析</h2>

      {/* Composition bar */}
      <div>
        <p className="text-xs text-slate-500 mb-2">资产构成</p>
        <div className="flex h-8 rounded-lg overflow-hidden w-full gap-px">
          <BarSegment label="个股" pct={c.stocks} color="#fbbf24" />
          <BarSegment label="期权" pct={c.options} color="#f87171" />
          <BarSegment label="ETF" pct={c.funds} color="#34d399" />
          <BarSegment label="现金" pct={c.cash} color="#60a5fa" />
        </div>
        <div className="flex flex-wrap gap-3 mt-2">
          {[
            { label: "个股", pct: c.stocks, color: "#fbbf24" },
            { label: "期权", pct: c.options, color: "#f87171" },
            { label: "ETF/基金", pct: c.funds, color: "#34d399" },
            { label: "现金/债券", pct: c.cash, color: "#60a5fa" },
          ].map(({ label, pct, color }) => (
            <div key={label} className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: color }} />
              {label}: {pct.toFixed(0)}%
            </div>
          ))}
        </div>
      </div>

      {/* Risk score */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-xs text-slate-500">组合风险评分</p>
          <span className="text-sm font-semibold" style={{ color: riskColor }}>
            {riskLabel}（{riskPct}/100）
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${riskPct}%`, backgroundColor: riskColor }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-slate-600 mt-0.5">
          <span>保守</span><span>中等</span><span>极激进</span>
        </div>
      </div>

      {/* Path alignment */}
      <div>
        <p className="text-xs text-slate-500 mb-2">与各路径的匹配度</p>
        <div className="flex flex-col gap-2">
          {PATHS.map((path) => {
            const alignment = alignments.find((a) => a.pathKey === path.key)!;
            const meta = alignmentMeta[alignment.score];
            return (
              <div
                key={path.key}
                className="flex items-start gap-3 rounded-xl bg-slate-800 px-3 py-2.5"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full mt-0.5 flex-shrink-0"
                  style={{ backgroundColor: pathColors[path.key] }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-sm font-medium text-white">{path.label}</span>
                    <span className={`text-xs ${meta.color}`}>{meta.label}</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">{alignment.advice}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top action items */}
      <div className="rounded-xl bg-slate-800 px-4 py-3">
        <p className="text-xs text-slate-400 font-semibold mb-2 uppercase tracking-wide">优先行动建议</p>
        <ol className="flex flex-col gap-2">
          {topAdvice.map((item, i) => (
            <li key={i} className="flex gap-2 text-xs text-slate-300 leading-relaxed">
              <span className="text-slate-600 flex-shrink-0">{i + 1}.</span>
              {item}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
