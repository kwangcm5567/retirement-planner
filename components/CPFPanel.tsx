"use client";

import { useState, useMemo } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer,
} from "recharts";
import {
  calculateCPFMonthly, projectCPFSA, getCPFRates, getCPFAllocation,
  getERS, getFRS, OW_CEILING_MONTHLY,
} from "@/lib/cpf";
import { fmt } from "@/lib/retirement";

interface Props {
  age: number;
  retirementAge: number;
  monthlySalary: number;
  monthlySavingsTarget: number;
  salaryGrowth: number;
}

const FRS = getFRS();
const ERS = getERS();
const ratePct = (n: number) => `${Number((n * 100).toFixed(1))}%`;

export default function CPFPanel({ age, retirementAge, monthlySalary, monthlySavingsTarget, salaryGrowth }: Props) {
  const [voluntaryTopup, setVoluntaryTopup] = useState(0);
  const [currentSA, setCurrentSA] = useState(0);
  const [tab, setTab] = useState<"breakdown" | "projection">("breakdown");

  const cpf = useMemo(
    () => calculateCPFMonthly(age, monthlySalary),
    [age, monthlySalary]
  );

  const externalNeeded = cpf.externalSavingsNeeded(monthlySavingsTarget);
  const rates = getCPFRates(age);
  const alloc = getCPFAllocation(age);

  const saProjection = useMemo(
    () => projectCPFSA(currentSA, age, retirementAge, monthlySalary, voluntaryTopup, salaryGrowth),
    [currentSA, age, retirementAge, monthlySalary, voluntaryTopup, salaryGrowth]
  );

  const finalSA = saProjection[saProjection.length - 1]?.balance ?? 0;
  const hitsFRS = finalSA >= FRS;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-white">CPF 计算器</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          你的公积金贡献明细 · SA 增长预测 · 实际需要额外存多少
        </p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-2">
        {[
          { id: "breakdown" as const, label: "月度贡献明细" },
          { id: "projection" as const, label: "SA 增长预测" },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition border ${
              tab === t.id ? "bg-slate-700 border-slate-600 text-white" : "border-slate-700 text-slate-400 hover:text-white"
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "breakdown" ? (
        <>
          {/* Key rates */}
          <div className="rounded-xl bg-slate-800/50 border border-slate-700 px-3 py-2.5 text-xs text-slate-400">
            <span className="text-slate-200 font-medium">年龄 {age} 岁适用费率：</span>
            雇员 {ratePct(rates.employee)} + 雇主 {ratePct(rates.employer)} = 合计 {ratePct(rates.total)} | 分配：OA {(alloc.oa * 100).toFixed(1)}% / SA {(alloc.sa * 100).toFixed(1)}% / MA {(alloc.ma * 100).toFixed(1)}%
          </div>

          {/* Monthly breakdown */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "税前月薪", value: fmt(cpf.grossMonthlySalary), sub: cpf.grossMonthlySalary > OW_CEILING_MONTHLY ? `CPF 上限 $${OW_CEILING_MONTHLY.toLocaleString()}` : "全额计算" },
              { label: "雇员 CPF 扣除", value: fmt(cpf.employeeContrib), sub: `${ratePct(rates.employee)} 税前扣除` },
              { label: "雇主额外贡献", value: fmt(cpf.employerContrib), sub: "直接进入你的 CPF", accent: true },
              { label: "实发到手", value: fmt(cpf.takeHome), sub: "税前扣 CPF 后" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-slate-800 px-3 py-3">
                <p className="text-[10px] text-slate-500 mb-1">{s.label}</p>
                <p className={`text-base font-bold ${s.accent ? "text-green-400" : "text-white"}`}>{s.value}</p>
                <p className="text-[10px] text-slate-600 mt-0.5">{s.sub}</p>
              </div>
            ))}
          </div>

          {/* OA/SA/MA allocation */}
          <div>
            <p className="text-xs text-slate-500 mb-2">每月 CPF 合计贡献 {fmt(cpf.totalContrib)} 分配到：</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "OA（普通账户）", value: cpf.toOA, color: "#60a5fa", desc: "2.5% 利率，可用于房贷/CPFIS投资" },
                { label: "SA（特别账户）", value: cpf.toSA, color: "#34d399", desc: "4% 利率，退休专用" },
                { label: "MA（医疗账户）", value: cpf.toMA, color: "#a78bfa", desc: "4% 利率，MediShield 保费" },
              ].map((a) => (
                <div key={a.label} className="rounded-xl bg-slate-800 px-3 py-3 border-t-2" style={{ borderColor: a.color }}>
                  <p className="text-[10px] text-slate-500">{a.label}</p>
                  <p className="text-base font-bold text-white mt-0.5">{fmt(a.value)}/月</p>
                  <p className="text-[10px] text-slate-600 mt-1">{a.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* External savings needed */}
          <div className={`rounded-xl border px-4 py-3 ${externalNeeded > 0 ? "border-yellow-800 bg-yellow-900/10" : "border-green-800 bg-green-900/10"}`}>
            <p className="text-xs text-slate-400 mb-1">你的储蓄目标 {fmt(monthlySavingsTarget)}/月</p>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-white">
                  CPF（OA+SA）已覆盖 {fmt(cpf.toOA + cpf.toSA)}/月
                </p>
                <p className={`text-xs mt-0.5 ${externalNeeded > 0 ? "text-yellow-400" : "text-green-400"}`}>
                  {externalNeeded > 0
                    ? `还需额外存入 ${fmt(externalNeeded)}/月（SRS + IBKR）`
                    : "CPF 贡献已足够覆盖储蓄目标 ✓"}
                </p>
              </div>
            </div>
            <p className="text-[10px] text-slate-600 mt-2">
              * CPF OA 2.5% 利率、SA 4% 利率计算于年终，房贷使用 OA 会减少可投资额。以上为简化估算。
            </p>
          </div>
        </>
      ) : (
        <>
          {/* SA projection inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-400">当前 SA 余额</label>
              <input
                type="number"
                value={currentSA}
                onChange={(e) => setCurrentSA(Number(e.target.value))}
                className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="0"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-400">SA 月度自愿充值（RSTU）</label>
              <input
                type="number"
                value={voluntaryTopup}
                onChange={(e) => setVoluntaryTopup(Number(e.target.value))}
                className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="0"
              />
              <span className="text-[10px] text-slate-600">年税务减免上限 $8,000 = 月均 $667</span>
            </div>
          </div>

          {/* Status */}
          <div className={`rounded-xl border px-4 py-3 ${hitsFRS ? "border-green-800 bg-green-900/10" : "border-yellow-800 bg-yellow-900/10"}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm font-semibold ${hitsFRS ? "text-green-400" : "text-yellow-400"}`}>
                  {hitsFRS ? `✓ 退休时 SA 预计达到 ${fmt(finalSA)}，超过 FRS` : `退休时 SA 预计 ${fmt(finalSA)}，距 FRS（${fmt(FRS)}）差 ${fmt(FRS - finalSA)}`}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  FRS ${(FRS / 1000).toFixed(0)}k → CPF LIFE 约 $1,500–$2,000/月 | ERS ${(ERS / 1000).toFixed(0)}k → 约 $2,500+/月
                </p>
              </div>
            </div>
          </div>

          {/* SA projection chart */}
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={saProjection} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="saGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#34d399" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="age" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }} label={{ value: "年龄", position: "insideBottom", offset: -2, fill: "#64748b", fontSize: 10 }} />
              <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={(v) => fmt(v)} width={68} />
              <Tooltip
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs">
                      <p className="text-slate-400 mb-1">年龄 {label}</p>
                      <p className="text-green-400">SA 余额: {fmt(payload[0].value as number)}</p>
                    </div>
                  ) : null
                }
              />
              <ReferenceLine y={FRS} stroke="#fbbf24" strokeDasharray="5 3"
                label={{ value: "FRS", fill: "#fbbf24", fontSize: 10 }} />
              <ReferenceLine y={ERS} stroke="#f87171" strokeDasharray="5 3"
                label={{ value: "ERS", fill: "#f87171", fontSize: 10 }} />
              <Area type="monotone" dataKey="balance" stroke="#34d399" strokeWidth={2} fill="url(#saGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
          <p className="text-xs text-slate-600">黄线 = Full Retirement Sum（{fmt(FRS)}）/ 红线 = Enhanced RS（{fmt(ERS)}）· 4% 利率复利，含自动 CPF 工资贡献</p>
        </>
      )}
    </div>
  );
}
