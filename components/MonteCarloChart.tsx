"use client";

import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Legend
} from "recharts";
import { MonteCarloResult } from "@/lib/monteCarlo";
import { fmt } from "@/lib/retirement";

interface Props {
  mc: MonteCarloResult;
  currentAge: number;
  targetNestEgg: number;
  color: string;
  label: string;
}

const CustomTooltip = ({
  active, payload, label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: number;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs shadow-xl">
      <p className="text-slate-400 mb-2">年龄 {label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  );
};

export default function MonteCarloChart({ mc, currentAge, targetNestEgg, color, label }: Props) {
  const data = mc.yearlyP10.map((_, i) => ({
    age: currentAge + i,
    P10: mc.yearlyP10[i],
    P50: mc.yearlyP50[i],
    P90: mc.yearlyP90[i],
  }));

  const successPct = Math.round(mc.successRate * 100);
  const successColor =
    successPct >= 80 ? "#34d399" : successPct >= 60 ? "#fbbf24" : "#f87171";

  return (
    <div className="flex flex-col gap-3">
      {/* Success rate headline */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-slate-800 px-4 py-3 col-span-1">
          <p className="text-xs text-slate-500 mb-1">达标概率</p>
          <p className="text-3xl font-bold" style={{ color: successColor }}>
            {successPct}%
          </p>
          <p className="text-xs mt-1" style={{ color: successColor }}>
            {successPct >= 80 ? "稳健 ✓" : successPct >= 60 ? "尚可，可优化" : "偏低，需调整"}
          </p>
        </div>
        <div className="rounded-xl bg-slate-800 px-4 py-3">
          <p className="text-xs text-slate-500 mb-1">中位结果 (P50)</p>
          <p className="text-xl font-bold text-white">{fmt(mc.p50)}</p>
          <p className="text-xs text-slate-600 mt-1">1000次模拟的中间值</p>
        </div>
        <div className="rounded-xl bg-slate-800 px-4 py-3">
          <p className="text-xs text-slate-500 mb-1">最差 10% (P10)</p>
          <p className="text-xl font-bold text-slate-400">{fmt(mc.p10)}</p>
          <p className="text-xs text-slate-600 mt-1">极端不利情景下</p>
        </div>
      </div>
      <div className="rounded-xl bg-slate-800/50 px-3 py-2 text-xs text-slate-500 leading-relaxed">
        <span className="text-slate-300 font-medium">达标概率</span>是指：在 1000 条随机收益率路径中，有多少比例在退休时超过该路径的目标资产。
        <span className="text-green-400"> ≥80%</span> 属于较安全范围；
        <span className="text-yellow-400"> 60–79%</span> 可接受但建议提高储蓄或延长时间；
        <span className="text-red-400"> &lt;60%</span> 建议重新调整方案。
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
          <defs>
            <linearGradient id={`grad-${label}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.15} />
              <stop offset="95%" stopColor={color} stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey="age" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }}
            tickFormatter={(v) => fmt(v)} width={68} />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: "#94a3b8" }}
            formatter={(v) => v === "P90" ? "乐观 (P90)" : v === "P50" ? "中位 (P50)" : "悲观 (P10)"} />
          <ReferenceLine y={targetNestEgg} stroke="#a78bfa" strokeDasharray="6 3"
            label={{ value: "目标", fill: "#a78bfa", fontSize: 11 }} />
          <Area type="monotone" dataKey="P90" stroke={color} strokeWidth={1.5}
            fill={`url(#grad-${label})`} strokeOpacity={0.6} />
          <Area type="monotone" dataKey="P50" stroke={color} strokeWidth={2.5}
            fill="none" />
          <Area type="monotone" dataKey="P10" stroke="#475569" strokeWidth={1.5}
            strokeDasharray="4 2" fill="none" />
        </AreaChart>
      </ResponsiveContainer>

      <p className="text-xs text-slate-600">
        灰色虚线 = 最差 10% 情景（倒霉情况） · 彩色实线 = 中位（一般情况） · 浅色填充区间 = 最优 10%（运气好情况） · 紫色虚线 = 目标资产
      </p>
    </div>
  );
}
