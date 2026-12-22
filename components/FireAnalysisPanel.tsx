"use client";

import { useState, useMemo } from "react";
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, Legend, ResponsiveContainer,
} from "recharts";
import { CoastFireResult } from "@/lib/coastFire";
import { SWRScenario } from "@/lib/swr";
import { runDrawdown } from "@/lib/monteCarlo";
import { fmt } from "@/lib/retirement";
import TooltipHint from "./Tooltip";

// ── Coast FIRE ──────────────────────────────────────────────────────────────

function CoastSection({ coast, color }: { coast: CoastFireResult; color: string }) {
  const chartData = coast.projectionWithContrib.map((p, i) => ({
    age: p.age,
    full: p.assets,
    coastOnly: coast.projectionCoastOnly[i]?.assets ?? 0,
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xl bg-slate-800 px-3 py-3 col-span-2">
          <div className="flex items-center gap-1 mb-1">
            <p className="text-xs text-slate-500">Coast FIRE 金额</p>
            <TooltipHint content="存到这个数字后，即使停止一切储蓄，靠复利增长也能在退休年龄自然达到目标。之后你的收入可以全部用于消费。" />
          </div>
          {coast.isAlreadyCoasting ? (
            <p className="text-2xl font-bold text-green-400">已达到 Coast FIRE ✓</p>
          ) : (
            <>
              <p className="text-2xl font-bold text-white">{fmt(coast.coastAmount)}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                距目标还差 <span className="text-yellow-400">{fmt(coast.gap)}</span>
              </p>
            </>
          )}
        </div>
        <div className="rounded-xl bg-slate-800 px-3 py-3">
          <p className="text-xs text-slate-500 mb-1">Coast 年龄</p>
          <p className="text-xl font-bold text-white">
            {coast.isAlreadyCoasting ? "现在" : coast.coastAge ? `${coast.coastAge} 岁` : "超出范围"}
          </p>
        </div>
        <div className="rounded-xl bg-slate-800 px-3 py-3">
          <p className="text-xs text-slate-500 mb-1">还需储蓄</p>
          <p className="text-xl font-bold text-white">
            {coast.isAlreadyCoasting ? "0 年" : coast.yearsToCoast ? `${coast.yearsToCoast} 年` : "N/A"}
          </p>
        </div>
      </div>

      {coast.isAlreadyCoasting && (
        <div className="rounded-xl bg-green-900/20 border border-green-800 px-4 py-3 text-sm text-green-300">
          🎉 恭喜！你已经达到 Coast FIRE 金额。理论上可以停止储蓄，靠现有资产的复利增长到退休年龄时达标。当然继续储蓄会让你退休更早或收入更高。
        </div>
      )}

      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey="age" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={(v) => fmt(v)} width={68} />
          <Tooltip
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs">
                  <p className="text-slate-400 mb-1">年龄 {label}</p>
                  {payload.map((p) => (
                    <p key={p.name as string} style={{ color: p.color as string }}>
                      {p.name === "full" ? "继续储蓄" : "停止储蓄"}: {fmt(p.value as number)}
                    </p>
                  ))}
                </div>
              ) : null
            }
          />
          <Legend
            formatter={(v) => v === "full" ? "继续储蓄轨迹" : "今日起停止储蓄"}
            wrapperStyle={{ fontSize: 12, color: "#94a3b8" }}
          />
          <ReferenceLine y={coast.coastAmount} stroke="#a78bfa" strokeDasharray="4 3"
            label={{ value: "Coast金额", fill: "#a78bfa", fontSize: 11 }} />
          <Line type="monotone" dataKey="full" stroke={color} strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="coastOnly" stroke="#64748b" strokeWidth={1.5} strokeDasharray="5 3" dot={false} />
        </LineChart>
      </ResponsiveContainer>
      <p className="text-xs text-slate-600">虚线 = 今天停止储蓄后的自然增长轨迹</p>
    </div>
  );
}

// ── SWR Sensitivity ──────────────────────────────────────────────────────────

function SWRSection({ scenarios, recommendedPathKey }: { scenarios: SWRScenario[]; recommendedPathKey?: string }) {
  const [activeSWR, setActiveSWR] = useState(0.04);
  const active = scenarios.find((s) => s.swr === activeSWR) ?? scenarios[2];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-1 mb-1">
        <p className="text-xs text-slate-500">选择安全提款率查看所需资产变化</p>
        <TooltipHint content="安全提款率（SWR）= 每年从资产中提取的比例。4% 规则基于 1994 年 Trinity Study，退休期 30 年成功率约 95%。提前退休（30年以上）建议用 3–3.5%。" />
      </div>

      {/* SWR selector */}
      <div className="flex gap-2 flex-wrap">
        {scenarios.map((s) => (
          <button
            key={s.swr}
            onClick={() => setActiveSWR(s.swr)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              activeSWR === s.swr
                ? "bg-purple-700 border-purple-600 text-white"
                : "bg-slate-800 border-slate-700 text-slate-400 hover:text-white"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-slate-800 px-4 py-3">
        <p className="text-xs text-slate-400 mb-1">{active.description}</p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-2">
          <div>
            <p className="text-[10px] text-slate-500 mb-0.5">所需总资产</p>
            <p className="text-xl font-bold text-purple-400">{fmt(active.requiredNestEgg)}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500 mb-0.5">理论持续年数</p>
            <p className="text-xl font-bold text-white">{active.sustainabilityYears}+ 年</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500 mb-0.5">倒推月被动收入</p>
            <p className="text-lg font-bold text-white">{fmt(active.impliedMonthlyIncome)}</p>
          </div>
        </div>
      </div>

      <div>
        <p className="text-xs text-slate-500 mb-2">各路径每月需存入（第一年）</p>
        <div className="flex flex-col gap-2">
          {active.paths.map((p) => (
            <div key={p.key}
              className={`flex items-center justify-between rounded-xl px-4 py-2.5 ${
                p.key === recommendedPathKey ? "border border-blue-700 bg-slate-800" : "bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                <span className="text-sm text-white">{p.label}</span>
                {p.key === recommendedPathKey && (
                  <span className="text-[10px] text-blue-400 bg-blue-900/30 px-1.5 rounded">推荐</span>
                )}
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-white">{fmt(p.monthlySavingsNeeded)}/月</p>
                {p.yearsToTarget !== null && (
                  <p className="text-[10px] text-slate-500">{p.yearsToTarget} 年达标</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main panel ────────────────────────────────────────────────────────────────

// ── Drawdown section ────────────────────────────────────────────────────────

function DrawdownSection({
  nestEgg, monthlyWithdrawal, annualReturn, annualVolatility, retirementAge, color,
}: {
  nestEgg: number; monthlyWithdrawal: number; annualReturn: number;
  annualVolatility: number; retirementAge: number; color: string;
}) {
  const [years, setYears] = useState(30);
  const [crashYear, setCrashYear] = useState<number>(0);
  const [crashMag, setCrashMag] = useState(0.3);

  const baseline = useMemo(() => runDrawdown({
    nestEgg, monthlyWithdrawal, annualReturn, annualVolatility, years,
  }), [nestEgg, monthlyWithdrawal, annualReturn, annualVolatility, years]);

  const withCrash = useMemo(() => crashYear > 0 ? runDrawdown({
    nestEgg, monthlyWithdrawal, annualReturn, annualVolatility, years,
    crashYear, crashMagnitude: crashMag,
  }) : null, [nestEgg, monthlyWithdrawal, annualReturn, annualVolatility, years, crashYear, crashMag]);

  const chartData = baseline.yearlyP50.map((_, i) => ({
    year: i,
    age: retirementAge + i,
    baseP10: baseline.yearlyP10[i],
    baseP50: baseline.yearlyP50[i],
    baseP90: baseline.yearlyP90[i],
    crashP50: withCrash ? withCrash.yearlyP50[i] : null,
  }));

  const survivalColor = (r: number) => r >= 0.9 ? "#34d399" : r >= 0.7 ? "#fbbf24" : "#f87171";

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl bg-slate-800/50 border border-slate-700 px-3 py-2.5 text-xs text-slate-400">
        模拟退休后每月提款 <span className="text-white font-semibold">{fmt(monthlyWithdrawal)}</span>，
        看资产能撑多少年。「收益序列风险」测试退休初期大崩盘的影响。
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">模拟退休年数</label>
          <div className="flex items-center gap-2">
            <input type="range" min={10} max={50} step={5} value={years}
              onChange={(e) => setYears(Number(e.target.value))} className="flex-1 accent-blue-500" />
            <span className="text-xs text-white w-10 text-right">{years} 年</span>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">压力测试：崩盘发生在第几年（0=不测试）</label>
          <div className="flex items-center gap-2">
            <input type="range" min={0} max={10} step={1} value={crashYear}
              onChange={(e) => setCrashYear(Number(e.target.value))} className="flex-1 accent-red-500" />
            <span className="text-xs text-white w-14 text-right">{crashYear === 0 ? "不测试" : `第 ${crashYear} 年`}</span>
          </div>
        </div>
        {crashYear > 0 && (
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400">崩盘幅度</label>
            <div className="flex items-center gap-2">
              <input type="range" min={0.1} max={0.6} step={0.1} value={crashMag}
                onChange={(e) => setCrashMag(Number(e.target.value))} className="flex-1 accent-red-500" />
              <span className="text-xs text-white w-10 text-right">-{(crashMag * 100).toFixed(0)}%</span>
            </div>
          </div>
        )}
      </div>

      {/* Survival rates */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-800 px-4 py-3">
          <p className="text-xs text-slate-500 mb-1">资产续存率（基准）</p>
          <p className="text-3xl font-bold" style={{ color: survivalColor(baseline.survivalRate) }}>
            {(baseline.survivalRate * 100).toFixed(0)}%
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {baseline.survivalRate >= 0.9 ? "✓ 资产很可能撑过退休期" : baseline.survivalRate >= 0.7 ? "尚可，考虑降低提款率" : "偏低，建议增加资产或降低支出"}
          </p>
        </div>
        {withCrash && (
          <div className="rounded-xl bg-slate-800 px-4 py-3 border border-red-900/50">
            <p className="text-xs text-slate-500 mb-1">崩盘后续存率（第 {crashYear} 年 -{(crashMag * 100).toFixed(0)}%）</p>
            <p className="text-3xl font-bold" style={{ color: survivalColor(withCrash.survivalRate) }}>
              {(withCrash.survivalRate * 100).toFixed(0)}%
            </p>
            <p className="text-xs text-red-400 mt-1">
              较基准下降 {((baseline.survivalRate - withCrash.survivalRate) * 100).toFixed(0)} 个百分点
            </p>
          </div>
        )}
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="drawGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.15} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey="age" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={(v) => fmt(v)} width={68} />
          <Tooltip
            content={({ active, payload, label: age }) =>
              active && payload?.length ? (
                <div className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs">
                  <p className="text-slate-400 mb-1">退休年龄 {age}</p>
                  {payload.map((p) => p.value != null && (
                    <p key={p.name as string} style={{ color: p.color as string }}>
                      {p.name === "baseP50" ? "中位余额" : p.name === "crashP50" ? "崩盘后中位" : p.name === "baseP10" ? "悲观" : "乐观"}: {fmt(p.value as number)}
                    </p>
                  ))}
                </div>
              ) : null
            }
          />
          <Area type="monotone" dataKey="baseP90" stroke={color} strokeWidth={1} fill={`url(#drawGrad)`} strokeOpacity={0.5} />
          <Area type="monotone" dataKey="baseP50" stroke={color} strokeWidth={2.5} fill="none" />
          <Area type="monotone" dataKey="baseP10" stroke="#475569" strokeWidth={1.5} strokeDasharray="4 2" fill="none" />
          {withCrash && <Line type="monotone" dataKey="crashP50" stroke="#f87171" strokeWidth={2} strokeDasharray="5 3" dot={false} />}
          <ReferenceLine y={0} stroke="#f87171" strokeDasharray="3 3" />
        </AreaChart>
      </ResponsiveContainer>
      <p className="text-xs text-slate-600">实线 = 中位余额 · 填充区间 = P10–P90 · 红色虚线 = 崩盘情景中位 · y=0 线以下 = 资产耗尽</p>
    </div>
  );
}

// ── Main panel ────────────────────────────────────────────────────────────────

interface Props {
  coast: CoastFireResult;
  swrScenarios: SWRScenario[];
  recommendedPathKey?: string;
  color: string;
  nestEgg?: number;
  monthlyWithdrawal?: number;
  annualReturn?: number;
  annualVolatility?: number;
  retirementAge?: number;
}

export default function FireAnalysisPanel({ coast, swrScenarios, recommendedPathKey, color, nestEgg, monthlyWithdrawal, annualReturn, annualVolatility, retirementAge }: Props) {
  const [tab, setTab] = useState<"coast" | "swr" | "drawdown">("coast");
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-white">FIRE 深度分析</h2>
        <p className="text-xs text-slate-500 mt-0.5">Coast FIRE 临界点 · 安全提款率敏感性</p>
      </div>
      <div className="rounded-xl bg-slate-800/50 border border-slate-700 px-3 py-2.5 text-xs text-slate-400 leading-relaxed">
        <span className="text-slate-200 font-medium">两个标签页分别回答不同问题：</span>
        <div className="mt-1 grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-slate-800 px-2 py-2">
            <p className="text-slate-200 font-medium">🏖️ Coast FIRE</p>
            <p className="mt-0.5">「我还需要存多久才能<span className="text-white">放弃储蓄</span>、让复利自动跑到退休？」达到 Coast 金额后，即使停止存钱，现有资产也能增长至目标。</p>
          </div>
          <div className="rounded-lg bg-slate-800 px-2 py-2">
            <p className="text-slate-200 font-medium">📐 提款率分析</p>
            <p className="mt-0.5">「提款率越低，<span className="text-white">退休金越安全</span>，但需要更多资产。」用于测算不同退休期长度（30年 vs 50年）对所需资产的影响。</p>
          </div>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[
          { id: "coast" as const, label: "🏖️ Coast FIRE" },
          { id: "swr" as const, label: "📐 提款率分析" },
          { id: "drawdown" as const, label: "📉 退休持续性" },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition border ${
              tab === t.id ? "bg-slate-700 border-slate-600 text-white" : "border-slate-700 text-slate-400 hover:text-white"
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "coast" && <CoastSection coast={coast} color={color} />}
      {tab === "swr" && <SWRSection scenarios={swrScenarios} recommendedPathKey={recommendedPathKey} />}
      {tab === "drawdown" && nestEgg && monthlyWithdrawal && annualReturn && annualVolatility && retirementAge ? (
        <DrawdownSection
          nestEgg={nestEgg}
          monthlyWithdrawal={monthlyWithdrawal}
          annualReturn={annualReturn}
          annualVolatility={annualVolatility}
          retirementAge={retirementAge}
          color={color}
        />
      ) : tab === "drawdown" ? (
        <div className="text-xs text-slate-500 text-center py-6">请先完成退休规划计算</div>
      ) : null}
    </div>
  );
}
