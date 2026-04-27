"use client";

import { useState, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { ScenarioParams, ScenarioResult, computeScenario, PRESET_ADJUSTMENTS } from "@/lib/whatIf";
import { fmt } from "@/lib/retirement";

const SCENARIO_COLORS = ["#60a5fa", "#34d399", "#fbbf24"];

interface Props {
  base: ScenarioParams;
}

export default function WhatIfPanel({ base }: Props) {
  const [adjustments, setAdjustments] = useState<(typeof PRESET_ADJUSTMENTS[number]["id"] | null)[]>([null, null]);

  const baseResult = useMemo(() => computeScenario(base, SCENARIO_COLORS[0]), [base]);

  const altResults: (ScenarioResult | null)[] = useMemo(
    () =>
      adjustments.map((adjId, i) => {
        if (!adjId) return null;
        const preset = PRESET_ADJUSTMENTS.find((p) => p.id === adjId);
        if (!preset) return null;
        const modified = { ...base } as Record<string, unknown>;
        if ("delta" in preset && preset.delta !== undefined) {
          modified[preset.field] = (base[preset.field as keyof ScenarioParams] as number) + preset.delta;
        } else if ("value" in preset && preset.value !== undefined) {
          modified[preset.field] = preset.value;
        }
        return computeScenario(modified as unknown as ScenarioParams, SCENARIO_COLORS[i + 1]);
      }),
    [adjustments, base]
  );

  // Build combined chart data
  const chartData = useMemo(() => {
    return baseResult.yearlyProjection.map((p, i) => {
      const row: Record<string, number> = { age: p.age, base: p.assets };
      altResults.forEach((r, j) => {
        if (r) row[`alt${j}`] = r.yearlyProjection[i]?.assets ?? 0;
      });
      return row;
    });
  }, [baseResult, altResults]);

  function StatDiff({ base, alt, label, format = fmt }: { base: number; alt: number; label: string; format?: (n: number) => string }) {
    const diff = alt - base;
    const sign = diff > 0 ? "+" : "";
    const color = diff > 0 ? "text-green-400" : diff < 0 ? "text-red-400" : "text-slate-400";
    return (
      <div className="rounded-lg bg-slate-800 px-3 py-2">
        <p className="text-[10px] text-slate-500 mb-0.5">{label}</p>
        <p className="text-sm font-bold text-white">{format(alt)}</p>
        <p className={`text-[10px] font-medium ${color}`}>{sign}{format(diff)}</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-white">What-If 方案对比</h2>
        <p className="text-xs text-slate-500 mt-0.5">选择调整项，实时对比退休年龄和收入的变化</p>
      </div>
      <div className="rounded-xl bg-slate-800/60 border border-slate-700 px-4 py-3 text-xs text-slate-400 leading-relaxed">
        <p className="text-slate-200 font-medium mb-1">💡 推荐这样用</p>
        <ol className="list-decimal list-inside space-y-1">
          <li>先在「方案 1」选 <span className="text-blue-300">加薪 10%</span>，「方案 2」选 <span className="text-green-300">储蓄率 +10%</span>，对比哪个对你影响更大</li>
          <li>找到收益最高的杠杆后，再探索「换激进路径」或「延迟退休 3 年」的效果</li>
          <li>表格里绿色 ↑ 代表比基准更好，红色 ↓ 代表更差</li>
        </ol>
      </div>

      {/* Scenario selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1].map((i) => (
          <div key={i}>
            <p className="text-xs text-slate-400 mb-2 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: SCENARIO_COLORS[i + 1] }} />
              方案 {i + 1}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setAdjustments((a) => { const n = [...a]; n[i] = null; return n; })}
                className={`text-xs px-2 py-1 rounded-lg border transition ${
                  adjustments[i] === null ? "bg-slate-700 border-slate-600 text-white" : "border-slate-700 text-slate-500 hover:text-slate-300"
                }`}
              >
                不对比
              </button>
              {PRESET_ADJUSTMENTS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => setAdjustments((a) => { const n = [...a]; n[i] = preset.id; return n; })}
                  className={`text-xs px-2 py-1 rounded-lg border transition ${
                    adjustments[i] === preset.id ? "border-transparent text-white" : "border-slate-700 text-slate-400 hover:text-slate-200"
                  }`}
                  style={adjustments[i] === preset.id ? { backgroundColor: SCENARIO_COLORS[i + 1] + "30", borderColor: SCENARIO_COLORS[i + 1] } : {}}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={220}>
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
                      {p.name === "base" ? "基准" : `方案 ${Number((p.name as string).replace("alt", "")) + 1}`}: {fmt(p.value as number)}
                    </p>
                  ))}
                </div>
              ) : null
            }
          />
          <Legend
            formatter={(v) => v === "base" ? `基准 (${baseResult.pathLabel}, 储蓄率${Math.round(base.savingsRate * 100)}%)` : `方案 ${Number(v.replace("alt", "")) + 1}`}
            wrapperStyle={{ fontSize: 11, color: "#94a3b8" }}
          />
          <Line type="monotone" dataKey="base" stroke={SCENARIO_COLORS[0]} strokeWidth={2} dot={false} />
          {altResults.map((r, i) =>
            r ? (
              <Line key={`alt${i}`} type="monotone" dataKey={`alt${i}`}
                stroke={SCENARIO_COLORS[i + 1]} strokeWidth={2} dot={false} strokeDasharray={i === 0 ? undefined : "5 3"} />
            ) : null
          )}
        </LineChart>
      </ResponsiveContainer>

      {/* Side by side comparison */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-slate-500 border-b border-slate-800">
              <th className="text-left py-2 pr-3 font-medium">指标</th>
              <th className="text-right py-2 px-3 font-medium" style={{ color: SCENARIO_COLORS[0] }}>基准</th>
              {altResults.map((r, i) => r ? (
                <th key={i} className="text-right py-2 px-3 font-medium" style={{ color: SCENARIO_COLORS[i + 1] }}>
                  方案 {i + 1}
                </th>
              ) : null)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {[
              { label: "退休年龄", val: (r: ScenarioResult) => `${r.retirementAge} 岁`, raw: (r: ScenarioResult) => r.retirementAge },
              { label: "月存入", val: (r: ScenarioResult) => fmt(r.monthlySavings), raw: (r: ScenarioResult) => r.monthlySavings },
              { label: "退休资产", val: (r: ScenarioResult) => fmt(r.finalAssets), raw: (r: ScenarioResult) => r.finalAssets },
              { label: "月被动收入", val: (r: ScenarioResult) => fmt(r.monthlyPassiveIncome), raw: (r: ScenarioResult) => r.monthlyPassiveIncome },
              { label: "月生活费", val: (r: ScenarioResult) => fmt(r.monthlyLeftover), raw: (r: ScenarioResult) => r.monthlyLeftover },
            ].map(({ label, val, raw }) => (
              <tr key={label} className="text-slate-300">
                <td className="py-2 pr-3">{label}</td>
                <td className="text-right py-2 px-3 text-white font-medium">{val(baseResult)}</td>
                {altResults.map((r, i) => r ? (
                  <td key={i} className="text-right py-2 px-3">
                    <span className="font-medium">{val(r)}</span>
                    {raw(r) !== raw(baseResult) && (
                      <span className={`ml-1 text-[10px] ${raw(r) > raw(baseResult) ? "text-green-400" : "text-red-400"}`}>
                        {raw(r) > raw(baseResult) ? "↑" : "↓"}{fmt(Math.abs(raw(r) - raw(baseResult)))}
                      </span>
                    )}
                  </td>
                ) : null)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
