"use client";

import { useState } from "react";
import { STOCK_TIERS, TierRecommendation, StockRec, AssetType } from "@/lib/stocks";
import { PathKey } from "@/lib/retirement";

const typeLabel: Record<AssetType, { text: string; color: string }> = {
  etf:              { text: "ETF", color: "bg-blue-900/40 text-blue-300" },
  mega_cap:         { text: "大盘股", color: "bg-green-900/40 text-green-300" },
  growth:           { text: "成长股", color: "bg-yellow-900/40 text-yellow-300" },
  leveraged:        { text: "杠杆", color: "bg-red-900/40 text-red-300" },
  options_strategy: { text: "期权", color: "bg-purple-900/40 text-purple-300" },
  dividend:         { text: "股息", color: "bg-teal-900/40 text-teal-300" },
};

function HoldingRow({ rec }: { rec: StockRec }) {
  const [open, setOpen] = useState(false);
  const tm = typeLabel[rec.type];
  return (
    <div className="border border-slate-800 rounded-xl overflow-hidden">
      <button
        className="w-full flex items-center gap-3 px-4 py-3 bg-slate-900 hover:bg-slate-800 transition text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="w-16 text-sm font-bold font-mono text-white flex-shrink-0">
          {rec.ticker === "CASH" ? "💵 CASH" : rec.ticker}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs text-slate-300 truncate">{rec.name}</div>
        </div>
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded ${tm.color} flex-shrink-0`}>
          {tm.text}
        </span>
        <div className="w-12 text-right">
          <span className="text-sm font-semibold text-white">{rec.weight}%</span>
        </div>
        <span className="text-slate-600 text-xs ml-1">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="px-4 py-3 bg-slate-950 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-slate-500 mb-1">为什么选它</p>
            <p className="text-slate-300 leading-relaxed">{rec.why}</p>
          </div>
          <div className="flex flex-col gap-2">
            <div>
              <span className="text-slate-500">买入区间：</span>
              <span className="text-white">{rec.entryZone}</span>
            </div>
            <div>
              <span className="text-slate-500">止损策略：</span>
              <span className="text-yellow-400">{rec.stopLoss}</span>
            </div>
            <div>
              <span className="text-slate-500">历史回报参考：</span>
              <span className="text-green-400">{rec.annualizedReturn}</span>
            </div>
            <div>
              <span className="text-red-400">主要风险：</span>
              <span className="text-slate-400"> {rec.risk}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TierPanel({ tier }: { tier: TierRecommendation }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl bg-slate-800 px-4 py-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs mb-3">
          <div>
            <p className="text-slate-500 mb-0.5">目标年化</p>
            <p className="font-semibold text-white">{tier.targetReturn}</p>
          </div>
          <div>
            <p className="text-slate-500 mb-0.5">波动率</p>
            <p className="font-semibold text-white">{tier.volatility}</p>
          </div>
          <div>
            <p className="text-slate-500 mb-0.5">Rebalance</p>
            <p className="font-semibold text-white">{tier.rebalanceFreq}</p>
          </div>
          <div>
            <p className="text-slate-500 mb-0.5">持仓数量</p>
            <p className="font-semibold text-white">{tier.holdings.length} 个标的</p>
          </div>
        </div>
        <p className="text-xs text-slate-400 border-t border-slate-700 pt-2">{tier.strategy}</p>
      </div>

      {/* Holdings */}
      <div className="flex flex-col gap-2">
        {tier.holdings.map((h) => (
          <HoldingRow key={h.ticker} rec={h} />
        ))}
      </div>

      {/* Rules */}
      <div className="rounded-xl bg-slate-900 border border-slate-700 px-4 py-3">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">铁律</p>
        <ol className="flex flex-col gap-1.5">
          {tier.keyRules.map((rule, i) => (
            <li key={i} className="flex gap-2 text-xs text-slate-300">
              <span className="text-slate-600 flex-shrink-0">{i + 1}.</span>
              {rule}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

interface Props {
  recommendedPathKey?: PathKey;
}

export default function StockRecommendations({ recommendedPathKey }: Props) {
  const defaultTab = recommendedPathKey
    ? STOCK_TIERS.findIndex((t) => t.pathKey === recommendedPathKey)
    : 1;
  const [activeTab, setActiveTab] = useState(Math.max(defaultTab, 0));

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-white">选股推荐系统</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          点击每只标的展开买入区间、止损策略和风险说明
        </p>
      </div>

      {/* Tier tabs */}
      <div className="flex gap-2 flex-wrap">
        {STOCK_TIERS.map((tier, i) => (
          <button
            key={tier.pathKey}
            onClick={() => setActiveTab(i)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
              activeTab === i
                ? "border-transparent text-slate-900"
                : "border-slate-700 text-slate-400 hover:text-white"
            }`}
            style={activeTab === i ? { backgroundColor: tier.color } : {}}
          >
            {tier.label}
            {tier.pathKey === recommendedPathKey && (
              <span className="ml-1 text-[9px] opacity-80">★ 推荐</span>
            )}
          </button>
        ))}
      </div>

      <TierPanel tier={STOCK_TIERS[activeTab]} />
    </div>
  );
}
