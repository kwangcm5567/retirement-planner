"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { PathResult, fmt } from "@/lib/retirement";

interface Props {
  paths: PathResult[];
  targetNestEgg: number;
  retirementAge: number;
}

function buildChartData(paths: PathResult[]) {
  if (paths.length === 0) return [];
  const ages = paths[0].yearlyProjection.map((p) => p.age);
  return ages.map((age, i) => {
    const row: Record<string, number> = { age };
    for (const path of paths) {
      row[path.key] = path.yearlyProjection[i]?.assets ?? 0;
    }
    return row;
  });
}

const CustomTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { color: string; name: string; value: number }[];
  label?: number;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm shadow-xl">
      <p className="text-slate-400 mb-2 font-medium">年龄 {label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {fmt(p.value)}
        </p>
      ))}
    </div>
  );
};

export default function GrowthChart({ paths, targetNestEgg, retirementAge }: Props) {
  const data = buildChartData(paths);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
      <h2 className="text-lg font-semibold text-white mb-1">资产增长轨迹</h2>
      <p className="text-xs text-slate-500 mb-4">
        目标总资产 {fmt(targetNestEgg)} · 退休年龄 {retirementAge}
      </p>
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis
            dataKey="age"
            stroke="#475569"
            tick={{ fill: "#94a3b8", fontSize: 12 }}
            label={{ value: "年龄", position: "insideBottomRight", offset: -4, fill: "#64748b" }}
          />
          <YAxis
            stroke="#475569"
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            tickFormatter={(v) => fmt(v)}
            width={72}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            wrapperStyle={{ paddingTop: 16, fontSize: 13, color: "#94a3b8" }}
            formatter={(value) => {
              const p = paths.find((x) => x.key === value);
              return p ? `${p.label} (${(p.annualReturn * 100).toFixed(0)}%/yr)` : value;
            }}
          />
          <ReferenceLine
            y={targetNestEgg}
            stroke="#a78bfa"
            strokeDasharray="6 3"
            label={{ value: "目标", fill: "#a78bfa", fontSize: 12 }}
          />
          <ReferenceLine
            x={retirementAge}
            stroke="#6366f1"
            strokeDasharray="6 3"
          />
          {paths.map((path) => (
            <Line
              key={path.key}
              type="monotone"
              dataKey={path.key}
              stroke={path.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
