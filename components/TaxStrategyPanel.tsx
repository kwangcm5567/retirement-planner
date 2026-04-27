"use client";

import { TaxStrategy } from "@/lib/taxStrategy";
import { fmt } from "@/lib/retirement";

const accountColors: Record<string, string> = {
  cpf_ma:  "text-purple-400 border-purple-800 bg-purple-900/20",
  cpf_sa:  "text-blue-400 border-blue-800 bg-blue-900/20",
  srs:     "text-green-400 border-green-800 bg-green-900/20",
  taxable: "text-slate-300 border-slate-700 bg-slate-800",
};

const accountIcon: Record<string, string> = {
  cpf_ma:  "🏥",
  cpf_sa:  "🏛️",
  srs:     "🌱",
  taxable: "📈",
};

interface Props {
  strategy: TaxStrategy;
}

export default function TaxStrategyPanel({ strategy }: Props) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-white">税务优化策略</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          基于你的收入，账户存入优先顺序与资产配置建议
        </p>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-slate-800 px-3 py-3">
          <p className="text-xs text-slate-500 mb-1">边际税率</p>
          <p className="text-xl font-bold text-white">{strategy.marginalBracket}</p>
          <p className="text-[10px] text-slate-600 mt-0.5 leading-tight">
            应税收入 {fmt(strategy.chargeableIncome)}/年<br/>
            （扣 CPF {fmt(strategy.annualCPFEmployee)}/年后）
          </p>
        </div>
        <div className="rounded-xl bg-slate-800 px-3 py-3">
          <p className="text-xs text-slate-500 mb-1">每年节省税务</p>
          <p className="text-xl font-bold text-green-400">{fmt(strategy.estimatedAnnualTaxSavings)}</p>
        </div>
        <div className="rounded-xl bg-slate-800 px-3 py-3">
          <p className="text-xs text-slate-500 mb-1">有效储蓄率</p>
          <p className="text-xl font-bold text-white">
            {(strategy.effectiveSavingsRate * 100).toFixed(0)}%
          </p>
        </div>
      </div>

      {/* Priority list */}
      <div className="rounded-xl bg-slate-800 px-4 py-3">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
          存入优先顺序
        </p>
        <ol className="flex flex-col gap-1.5">
          {strategy.priority.map((step, i) => (
            <li key={i} className="text-xs text-slate-300">{step}</li>
          ))}
        </ol>
      </div>

      {/* Account breakdown */}
      <div className="flex flex-col gap-3">
        {strategy.accounts.map((acct) => {
          const cls = accountColors[acct.type] ?? accountColors.taxable;
          const icon = accountIcon[acct.type] ?? "📁";
          return (
            <div key={acct.name} className={`rounded-xl border px-4 py-3 ${cls}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span>{icon}</span>
                  <span className="text-sm font-semibold text-white">{acct.name}</span>
                </div>
                <span className="text-lg font-bold text-white">
                  {fmt(acct.monthlyContribution)}
                  <span className="text-xs font-normal text-slate-400">/月</span>
                </span>
              </div>
              <p className="text-xs text-slate-400 mb-1">{acct.taxBenefit}</p>
              <div className="flex flex-wrap gap-3 mt-2 text-xs">
                <span>
                  <span className="text-slate-500">最佳资产：</span>
                  <span className="text-slate-200">{acct.bestAssets}</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5 border-t border-slate-700/50 pt-1.5">
                {acct.note}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
