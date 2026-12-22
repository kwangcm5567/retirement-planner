"use client";

import { useState, useMemo } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { computeCashFlow, projectCPFBalances, type MonthlyExpenses } from "@/lib/cashFlow";
import { getFRS } from "@/lib/cpf";
import { fmt } from "@/lib/retirement";

const LS_KEY = "cashFlowData";

function getSaved(): Partial<{ oa: number; sa: number; ma: number; voluntarySA: number }> {
  if (typeof window === "undefined") return {};
  try {
    const s = localStorage.getItem(LS_KEY);
    return s ? JSON.parse(s) : {};
  } catch { return {}; }
}

interface Props {
  age: number;
  retirementAge: number;
  grossSalary: number;
  expenses: MonthlyExpenses;
  recommendedMonthlySavings: number;
  salaryGrowth: number;
}

function WaterfallRow({
  label, value, positive, dim, big, indent,
}: {
  label: string; value: number; positive?: boolean; dim?: boolean; big?: boolean; indent?: boolean;
}) {
  const color = dim ? "text-slate-500" : positive ? "text-green-400" : value < 0 ? "text-red-400" : "text-white";
  return (
    <div className={`flex items-center justify-between py-2 ${indent ? "pl-4" : ""} border-b border-slate-800/50 last:border-0`}>
      <span className={`text-xs ${dim ? "text-slate-500" : "text-slate-300"}`}>{label}</span>
      <span className={`text-sm font-${big ? "bold" : "medium"} ${color}`}>
        {value >= 0 ? "" : "−"}{fmt(Math.abs(value))}
      </span>
    </div>
  );
}

export default function CashFlowPanel({
  age, retirementAge, grossSalary, expenses, recommendedMonthlySavings, salaryGrowth,
}: Props) {
  const saved = useMemo(() => getSaved(), []);
  const [currentOA, setCurrentOA] = useState(saved.oa ?? 0);
  const [currentSA, setCurrentSA] = useState(saved.sa ?? 0);
  const [currentMA, setCurrentMA] = useState(saved.ma ?? 0);
  const [voluntarySA, setVoluntarySA] = useState(saved.voluntarySA ?? 0);
  const [tab, setTab] = useState<"cashflow" | "cpf">("cashflow");

  function persist(updates: Partial<{ oa: number; sa: number; ma: number; voluntarySA: number }>) {
    const next = { oa: currentOA, sa: currentSA, ma: currentMA, voluntarySA, ...updates };
    try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }

  const cf = useMemo(
    () => computeCashFlow(age, grossSalary, expenses),
    [age, grossSalary, expenses]
  );

  const cpfProjection = useMemo(
    () => projectCPFBalances(currentOA, currentSA, currentMA, age, retirementAge, grossSalary, voluntarySA, salaryGrowth),
    [currentOA, currentSA, currentMA, age, retirementAge, grossSalary, voluntarySA, salaryGrowth]
  );

  const finalCPF = cpfProjection[cpfProjection.length - 1];
  const FRS = getFRS();

  const savingsGap = recommendedMonthlySavings - cf.availableForSavings;
  const hasGap = savingsGap > 0;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-white">月度现金流 & CPF 预测</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          扣除 CPF 和日常支出后，你每月实际能存多少 · CPF 各账户预测余额
        </p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-2">
        {[
          { id: "cashflow" as const, label: "月度现金流" },
          { id: "cpf" as const, label: "CPF 余额预测" },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition border ${
              tab === t.id ? "bg-slate-700 border-slate-600 text-white" : "border-slate-700 text-slate-400 hover:text-white"
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "cashflow" ? (
        <>
          {/* Waterfall breakdown */}
          <div className="rounded-xl bg-slate-800/60 border border-slate-700 px-4 py-2">
            <WaterfallRow label="税前月薪" value={cf.gross} />
            <WaterfallRow label="CPF 员工扣款" value={-cf.cpfEmployee} indent />
            <WaterfallRow label="实发到手" value={cf.takeHome} big />
            {expenses.rent > 0 && (
              <WaterfallRow label="住房支出（房租 / 房贷）" value={-expenses.rent} indent />
            )}
            {expenses.installments > 0 && (
              <WaterfallRow label="分期付款（车贷 / 个人贷款）" value={-expenses.installments} indent />
            )}
            {expenses.living > 0 && (
              <WaterfallRow label="日常生活（餐饮 / 交通 / 水电）" value={-expenses.living} indent />
            )}
            {cf.totalExpenses > 0 && (
              <WaterfallRow label="月度支出合计" value={-cf.totalExpenses} />
            )}
            <WaterfallRow
              label="可用于储蓄 / 投资"
              value={cf.availableForSavings}
              positive={cf.availableForSavings > 0}
              big
            />
          </div>

          {/* Summary stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl bg-slate-800 px-3 py-3">
              <p className="text-[10px] text-slate-500 mb-1">实发到手</p>
              <p className="text-base font-bold text-white">{fmt(cf.takeHome)}</p>
              <p className="text-[10px] text-slate-600 mt-0.5">CPF 扣 {fmt(cf.cpfEmployee)}</p>
            </div>
            <div className="rounded-xl bg-slate-800 px-3 py-3">
              <p className="text-[10px] text-slate-500 mb-1">雇主额外贡献 CPF</p>
              <p className="text-base font-bold text-green-400">+{fmt(cf.cpfEmployer)}</p>
              <p className="text-[10px] text-slate-600 mt-0.5">直接进 CPF</p>
            </div>
            <div className="rounded-xl bg-slate-800 px-3 py-3">
              <p className="text-[10px] text-slate-500 mb-1">月度支出合计</p>
              <p className="text-base font-bold text-red-400">{fmt(cf.totalExpenses)}</p>
              <p className="text-[10px] text-slate-600 mt-0.5">
                占到手 {Math.round((cf.totalExpenses / Math.max(cf.takeHome, 1)) * 100)}%
              </p>
            </div>
            <div className={`rounded-xl px-3 py-3 ${cf.availableForSavings > 0 ? "bg-green-900/20 border border-green-800" : "bg-red-900/20 border border-red-800"}`}>
              <p className="text-[10px] text-slate-500 mb-1">可储蓄金额</p>
              <p className={`text-base font-bold ${cf.availableForSavings > 0 ? "text-green-400" : "text-red-400"}`}>
                {fmt(cf.availableForSavings)}
              </p>
              <p className="text-[10px] text-slate-600 mt-0.5">
                到手 {Math.round(cf.savingsCapacityRate * 100)}%
              </p>
            </div>
          </div>

          {/* Savings gap analysis */}
          {recommendedMonthlySavings > 0 && (
            <div className={`rounded-xl border px-4 py-3 ${hasGap ? "border-yellow-800 bg-yellow-900/10" : "border-green-800 bg-green-900/10"}`}>
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold text-slate-200">与推荐储蓄目标对比</p>
                <span className={`text-xs font-bold ${hasGap ? "text-yellow-400" : "text-green-400"}`}>
                  {hasGap ? `缺口 ${fmt(savingsGap)}/月` : "可覆盖 ✓"}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${hasGap ? "bg-yellow-500" : "bg-green-500"}`}
                    style={{ width: `${Math.min(100, Math.round((cf.availableForSavings / Math.max(recommendedMonthlySavings, 1)) * 100))}%` }}
                  />
                </div>
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  {Math.round((cf.availableForSavings / Math.max(recommendedMonthlySavings, 1)) * 100)}% / 100%
                </span>
              </div>
              <p className="text-[10px] text-slate-500 mt-2">
                推荐储蓄 {fmt(recommendedMonthlySavings)}/月 · 可用 {fmt(cf.availableForSavings)}/月
                {hasGap && "。建议考虑：削减支出、增加收入，或延长退休年龄。"}
              </p>
            </div>
          )}

          {/* CPF monthly allocation info */}
          <div>
            <p className="text-xs text-slate-500 mb-2">
              每月 CPF 合计贡献 {fmt(cf.cpfOA + cf.cpfSA + cf.cpfMA)} 分配：
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "OA 普通账户", value: cf.cpfOA, color: "#60a5fa", desc: "2.5% · 可用于房贷/CPFIS" },
                { label: "SA 特别账户", value: cf.cpfSA, color: "#34d399", desc: "4% · 退休专用" },
                { label: "MA 医疗账户", value: cf.cpfMA, color: "#a78bfa", desc: "4% · MediShield 保费" },
              ].map((a) => (
                <div key={a.label} className="rounded-xl bg-slate-800 px-3 py-3 border-t-2" style={{ borderColor: a.color }}>
                  <p className="text-[10px] text-slate-500">{a.label}</p>
                  <p className="text-sm font-bold text-white mt-0.5">{fmt(a.value)}/月</p>
                  <p className="text-[10px] text-slate-600 mt-1">{a.desc}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-slate-600 mt-2">
              * 以上为雇员 + 雇主合计贡献的月均分配。雇主贡献（{fmt(cf.cpfEmployer)}/月）直接进入你的 CPF，不影响到手工资。
            </p>
          </div>
        </>
      ) : (
        <>
          {/* CPF current balances inputs */}
          <div className="grid grid-cols-3 gap-3">
            {([
              { label: "OA 现有余额", key: "oa" as const, state: currentOA, setState: setCurrentOA, color: "#60a5fa" },
              { label: "SA 现有余额", key: "sa" as const, state: currentSA, setState: setCurrentSA, color: "#34d399" },
              { label: "MA 现有余额", key: "ma" as const, state: currentMA, setState: setCurrentMA, color: "#a78bfa" },
            ]).map((f) => (
              <div key={f.key} className="flex flex-col gap-1">
                <label className="text-xs font-medium" style={{ color: f.color }}>{f.label}</label>
                <input
                  type="number"
                  value={f.state}
                  onChange={(e) => {
                    f.setState(Number(e.target.value));
                    persist({ [f.key]: Number(e.target.value) });
                  }}
                  className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="0"
                />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">SA 月度自愿充值（RSTU）</label>
            <input
              type="number"
              value={voluntarySA}
              onChange={(e) => {
                setVoluntarySA(Number(e.target.value));
                persist({ voluntarySA: Number(e.target.value) });
              }}
              className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-full md:w-48"
              placeholder="0"
            />
            <span className="text-[10px] text-slate-600">年税务减免上限 $8,000 = 月均 $667</span>
          </div>

          {/* Retirement CPF summary */}
          {finalCPF && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: `退休时 OA`, value: finalCPF.oa, color: "#60a5fa" },
                { label: `退休时 SA`, value: finalCPF.sa, color: "#34d399", note: finalCPF.sa >= FRS ? "已达 FRS ✓" : `差 FRS ${fmt(FRS - finalCPF.sa)}` },
                { label: `退休时 MA`, value: finalCPF.ma, color: "#a78bfa" },
                { label: `CPF 总余额`, value: finalCPF.total, color: "#f59e0b", big: true },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-slate-800 px-3 py-3">
                  <p className="text-[10px] text-slate-500 mb-1">{s.label}</p>
                  <p className={`text-${s.big ? "lg" : "base"} font-bold`} style={{ color: s.color }}>{fmt(s.value)}</p>
                  {s.note && (
                    <p className={`text-[10px] mt-0.5 ${s.value >= FRS ? "text-green-500" : "text-yellow-500"}`}>{s.note}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Stacked CPF area chart */}
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={cpfProjection} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
              <defs>
                {[
                  { id: "oaGrad", color: "#60a5fa" },
                  { id: "saGrad", color: "#34d399" },
                  { id: "maGrad", color: "#a78bfa" },
                ].map(({ id, color }) => (
                  <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={color} stopOpacity={0.05} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="age" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={(v) => fmt(v)} width={68} />
              <Tooltip
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs space-y-0.5">
                      <p className="text-slate-400 mb-1">年龄 {label}</p>
                      {payload.map((p) => (
                        <p key={p.dataKey as string} style={{ color: p.color }}>{p.name}: {fmt(p.value as number)}</p>
                      ))}
                      <p className="text-white font-semibold mt-1 pt-1 border-t border-slate-700">
                        合计: {fmt((payload[0]?.value as number ?? 0) + (payload[1]?.value as number ?? 0) + (payload[2]?.value as number ?? 0))}
                      </p>
                    </div>
                  ) : null
                }
              />
              <ReferenceLine y={FRS} stroke="#fbbf24" strokeDasharray="5 3"
                label={{ value: `FRS ${fmt(FRS)}`, fill: "#fbbf24", fontSize: 10 }} />
              <Area type="monotone" dataKey="ma" name="MA" stackId="cpf" stroke="#a78bfa" fill="url(#maGrad)" strokeWidth={1.5} dot={false} />
              <Area type="monotone" dataKey="sa" name="SA" stackId="cpf" stroke="#34d399" fill="url(#saGrad)" strokeWidth={1.5} dot={false} />
              <Area type="monotone" dataKey="oa" name="OA" stackId="cpf" stroke="#60a5fa" fill="url(#oaGrad)" strokeWidth={1.5} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-3 text-[10px] text-slate-500">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-400 inline-block" />OA 2.5%</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" />SA 4%</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-400 inline-block" />MA 4%</span>
            <span className="text-slate-600 ml-auto">OA 利率实际按阶梯计算（$20k 以下 3.5%），此处简化</span>
          </div>
        </>
      )}
    </div>
  );
}
