"use client";

import { useState } from "react";
import { getFRS } from "@/lib/cpf";
import { fmt } from "@/lib/retirement";
import TooltipHint from "./Tooltip";

interface IncomeSource {
  id: string;
  label: string;
  icon: string;
  amount: number;
  description: string;
}

const DEFAULT_SOURCES: IncomeSource[] = [
  { id: "cpf",    label: "CPF LIFE 月金",    icon: "🏛️", amount: 0,    description: `新加坡公积金终身入息计划（CPF LIFE）。存满 Full Retirement Sum（FRS，今年 $${getFRS().toLocaleString()}）的标准计划，65 岁起约领 $1,500–$2,000/月，终身发放。可到 cpf.gov.sg 用「CPF LIFE Estimator」查你的估算金额。` },
  { id: "rental", label: "租金净收入",        icon: "🏠", amount: 0,    description: "新加坡出租 HDB 或私宅的净收入（扣除贷款、管理费、维修）。参考：新加坡一房 HDB 月租约 $1,500–$2,500，私宅两房约 $2,500–$4,000。若有房贷未还清，只填净收入部分。" },
  { id: "side",   label: "兼职 / 顾问收入",  icon: "💼", amount: 0,    description: "退休后可能的弹性收入，如顾问、培训、自由职业、Grab司机等。建议保守估算：只填你确信能持续的部分，一般 $500–$2,000/月较现实。" },
  { id: "divid",  label: "股息收入（额外）",  icon: "💸", amount: 0,    description: "持有 SG REITs / 高股息 ETF（如 SCHD、STI ETF）的股息收入。注意：投资组合的 4% SWR 已含股息回报，这里只填超出 SWR 覆盖范围的额外股息部分，避免重复计算。" },
];

interface Props {
  investmentIncome: number;      // from 4% SWR
  targetMonthlyExpenses: number; // what user needs to live
}

export default function IncomeStackPanel({ investmentIncome, targetMonthlyExpenses }: Props) {
  const [sources, setSources] = useState<IncomeSource[]>(DEFAULT_SOURCES);

  const otherTotal = sources.reduce((s, src) => s + src.amount, 0);
  const totalIncome = investmentIncome + otherTotal;
  const coverage = targetMonthlyExpenses > 0 ? totalIncome / targetMonthlyExpenses : 0;
  const gap = Math.max(targetMonthlyExpenses - totalIncome, 0);
  const surplus = Math.max(totalIncome - targetMonthlyExpenses, 0);

  // Required investment assets if other sources reduce the needed amount
  const reducedInvestmentNeeded = Math.max(targetMonthlyExpenses - otherTotal, 0);
  const reducedNestEgg = Math.round((reducedInvestmentNeeded * 12) / 0.04);
  const originalNestEgg = Math.round((targetMonthlyExpenses * 12) / 0.04);
  const nestEggReduction = originalNestEgg - reducedNestEgg;

  function update(id: string, amount: number) {
    setSources((prev) => prev.map((s) => s.id === id ? { ...s, amount } : s));
  }

  const barMax = Math.max(totalIncome, targetMonthlyExpenses);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-white">退休收入叠加</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          除了投资组合，你还可能有其他收入——把它们叠加进来，算出你<span className="text-white">实际需要多少投资资产</span>
        </p>
      </div>
      <div className="rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2.5 text-xs text-slate-400 leading-relaxed">
        <span className="text-slate-200 font-medium">怎么用：</span>拖动下方滑块输入各项收入金额。每增加一项收入，所需投资总资产就会减少——比如 CPF LIFE 每月 $1,500，就能少积累约 <span className="text-green-400">$450,000</span> 的投资资产（$1,500×12÷4%）。
      </div>

      {/* Stack bar */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-slate-500">收入来源</p>
          <p className="text-xs font-bold text-white">{fmt(totalIncome)}/月</p>
        </div>
        <div className="flex h-6 rounded-lg overflow-hidden w-full gap-px">
          <div className="bg-purple-600 flex items-center justify-center text-[10px] text-white font-medium"
            style={{ width: `${(investmentIncome / barMax) * 100}%`, minWidth: investmentIncome > 0 ? 4 : 0 }}
            title={`投资收益: ${fmt(investmentIncome)}`}>
            {investmentIncome / barMax > 0.15 ? "投资" : ""}
          </div>
          {sources.filter((s) => s.amount > 0).map((s, i) => {
            const colors = ["bg-blue-500", "bg-green-500", "bg-yellow-500", "bg-teal-500"];
            return (
              <div key={s.id}
                className={`${colors[i % colors.length]} flex items-center justify-center text-[10px] text-white font-medium`}
                style={{ width: `${(s.amount / barMax) * 100}%`, minWidth: s.amount > 0 ? 4 : 0 }}
                title={`${s.label}: ${fmt(s.amount)}`}>
                {s.amount / barMax > 0.12 ? s.icon : ""}
              </div>
            );
          })}
        </div>
        <div className="relative mt-1">
          <div className="absolute top-0 h-4 border-l-2 border-red-500"
            style={{ left: `${(targetMonthlyExpenses / barMax) * 100}%` }} />
          <p className="text-[10px] text-red-400 mt-5"
            style={{ marginLeft: `${Math.max((targetMonthlyExpenses / barMax) * 100 - 8, 0)}%` }}>
            目标 {fmt(targetMonthlyExpenses)}
          </p>
        </div>
      </div>

      {/* Status */}
      <div className={`rounded-xl border px-4 py-3 ${
        coverage >= 1 ? "border-green-800 bg-green-900/20" : "border-yellow-800 bg-yellow-900/20"
      }`}>
        <div className="flex items-center justify-between">
          <p className={`text-sm font-semibold ${coverage >= 1 ? "text-green-400" : "text-yellow-400"}`}>
            {coverage >= 1
              ? `✓ 收入覆盖率 ${Math.round(coverage * 100)}% — 每月盈余 ${fmt(surplus)}`
              : `收入覆盖率 ${Math.round(coverage * 100)}% — 每月缺口 ${fmt(gap)}`}
          </p>
        </div>
        {nestEggReduction > 0 && (
          <p className="text-xs text-slate-400 mt-1">
            其他收入减少了 <span className="text-green-400 font-medium">{fmt(nestEggReduction)}</span> 的所需投资资产（原需 {fmt(originalNestEgg)}，现只需 {fmt(reducedNestEgg)}）
          </p>
        )}
      </div>

      {/* Income source inputs */}
      <div className="flex flex-col gap-3">
        {sources.map((src) => (
          <div key={src.id} className="rounded-xl bg-slate-800 px-4 py-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span>{src.icon}</span>
                <span className="text-sm font-medium text-white">{src.label}</span>
                <TooltipHint content={src.description} />
              </div>
              <span className="text-sm font-bold text-white">{fmt(src.amount)}/月</span>
            </div>
            <input
              type="range"
              min={0} max={10000} step={100}
              value={src.amount}
              onChange={(e) => update(src.id, Number(e.target.value))}
              className="w-full accent-blue-500"
            />
            <div className="flex justify-between text-[10px] text-slate-600 mt-0.5">
              <span>$0</span><span>$10,000</span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-600">
        * CPF LIFE 实际月金需登录 cpf.gov.sg 用「CPF LIFE Estimator」查询个人估算，以上数字仅作规划参考。
      </p>
    </div>
  );
}
