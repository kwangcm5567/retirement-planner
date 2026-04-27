"use client";

import { MonthlyActionPlan } from "@/lib/actionPlan";
import { RebalanceReport } from "@/lib/rebalance";
import { fmt } from "@/lib/retirement";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">{title}</p>
      {children}
    </div>
  );
}

interface Props {
  plan: MonthlyActionPlan;
  rebalance: RebalanceReport;
  currentMonth: string;
}

export default function ActionPlanPanel({ plan, rebalance, currentMonth }: Props) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">月度执行计划</h2>
          <p className="text-xs text-slate-500 mt-0.5">{currentMonth} — 本月需要完成的具体动作</p>
        </div>
        <div className="rounded-xl bg-slate-800 px-3 py-2 text-right">
          <p className="text-[10px] text-slate-500">本月总存入</p>
          <p className="text-base font-bold text-white">{fmt(plan.monthlySavings)}</p>
        </div>
      </div>
      <div className="rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2.5 text-xs text-slate-400 leading-relaxed">
        <span className="text-slate-200 font-medium">如何使用这份计划：</span>
        按 ①②③④ 顺序操作。先把钱转入对应账户，再按买入清单下单，最后对照检查清单确认本月完成。这份计划每次重新计算时自动更新。
        <span className="text-slate-600 block mt-1">* 所有股数和价格基于历史估算，下单前务必在券商（如 IBKR / Tiger Brokers）确认实时价格。本计划为辅助规划工具，不构成投资建议。</span>
      </div>

      {/* Next milestone */}
      {plan.nextMilestone && (
        <div className="rounded-xl bg-blue-900/20 border border-blue-800 px-4 py-3">
          <p className="text-xs text-blue-400 font-semibold mb-1">下一个里程碑</p>
          <p className="text-sm font-semibold text-white">{plan.nextMilestone.label}</p>
          <div className="mt-2 h-1.5 rounded-full bg-slate-700 overflow-hidden">
            <div className="h-full bg-blue-500 rounded-full"
              style={{ width: `${Math.min(((plan.nextMilestone.amount - plan.nextMilestone.remaining) / plan.nextMilestone.amount) * 100, 100)}%` }} />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            还差 {fmt(plan.nextMilestone.remaining)} · 约 {plan.nextMilestone.monthsAway} 个月后达到
          </p>
        </div>
      )}

      {/* Account transfers */}
      <Section title="① 账户转账（优先顺序）">
        <div className="flex flex-col gap-2">
          {plan.accounts.map((acct, i) => (
            <div key={acct.account} className="flex items-center gap-3 rounded-xl bg-slate-800 px-4 py-2.5">
              <span className="w-5 h-5 rounded-full bg-slate-700 text-xs text-slate-400 flex items-center justify-center flex-shrink-0">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white">{acct.account}</p>
                <p className="text-xs text-slate-500">{acct.note}</p>
              </div>
              <p className="text-sm font-bold text-white flex-shrink-0">{fmt(acct.amount)}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Buy orders */}
      <Section title="② 本月买入清单">
        <div className="rounded-xl bg-slate-800 overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left px-4 py-2.5 text-slate-400 font-medium">标的</th>
                <th className="text-right px-4 py-2.5 text-slate-400 font-medium">金额</th>
                <th className="text-right px-4 py-2.5 text-slate-400 font-medium">约</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {plan.buys.map((buy) => (
                <tr key={buy.ticker}>
                  <td className="px-4 py-2.5">
                    <p className="font-bold text-white font-mono">{buy.ticker}</p>
                    <p className="text-slate-500 text-[10px] mt-0.5">{buy.reasoning}</p>
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-white">{fmt(buy.dollarAmount)}</td>
                  <td className="px-4 py-2.5 text-right text-slate-400">
                    {buy.shares ? `${buy.shares} 股` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-slate-600 mt-1.5">* 股数基于参考价格估算，买入前请确认实时价格</p>
      </Section>

      {/* Rebalance section */}
      <Section title="③ 持仓偏离诊断">
        <div className={`rounded-xl border px-4 py-3 ${
          rebalance.needsRebalance
            ? "border-yellow-800 bg-yellow-900/10"
            : "border-green-800 bg-green-900/10"
        }`}>
          <div className="flex items-center justify-between mb-2">
            <p className={`text-xs font-semibold ${rebalance.needsRebalance ? "text-yellow-400" : "text-green-400"}`}>
              {rebalance.needsRebalance ? "⚠ 建议 Rebalance" : "✓ 组合在阈值内"}
            </p>
            <span className="text-xs text-slate-500">偏离度 {rebalance.driftScore}%</span>
          </div>
          <p className="text-xs text-slate-400">{rebalance.summary}</p>
          {rebalance.needsRebalance && (
            <div className="mt-3 flex flex-col gap-1.5">
              {rebalance.positions.filter((p) => p.action !== "hold").slice(0, 5).map((pos) => (
                <div key={pos.ticker} className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-white w-16">{pos.ticker}</span>
                  <span className="text-slate-500">{pos.currentPct}% → {pos.targetPct}%</span>
                  <span className={pos.action === "buy" ? "text-green-400" : "text-red-400"}>
                    {pos.action === "buy" ? "买入" : "卖出"} {fmt(pos.actionAmount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Section>

      {/* Monthly checklist */}
      <Section title="④ 月度检查清单">
        <div className="flex flex-col gap-2">
          {plan.checkIn.map((item, i) => (
            <div key={i} className="flex items-start gap-2.5 rounded-lg bg-slate-800 px-3 py-2">
              <div className="w-4 h-4 rounded border border-slate-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300">{item}</p>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
