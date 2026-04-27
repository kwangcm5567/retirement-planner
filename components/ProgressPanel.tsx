"use client";

import { useState, useEffect, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ReferenceLine, ResponsiveContainer,
} from "recharts";
import { fmt } from "@/lib/retirement";

const LS_KEY = "retirementProgress";

interface ProgressEntry {
  date: string;       // ISO date string YYYY-MM
  actualAssets: number;
}

interface Props {
  yearlyProjection: { age: number; assets: number }[];
  currentAge: number;
  color: string;
  label: string;
}

function monthsBetween(a: string, b: string) {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return (by - ay) * 12 + (bm - am);
}

export default function ProgressPanel({ yearlyProjection, currentAge, color, label }: Props) {
  const [entries, setEntries] = useState<ProgressEntry[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [saved, setSaved] = useState(false);

  // Load from localStorage after mount (avoids hydration mismatch)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) setEntries(JSON.parse(raw));
    } catch { /* ignore */ }
  }, []);

  function persist(next: ProgressEntry[]) {
    setEntries(next);
    try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }

  function handleRecord() {
    const amount = Number(inputValue);
    if (!amount || amount < 0) return;
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const next = [
      ...entries.filter((e) => e.date !== dateKey),
      { date: dateKey, actualAssets: amount },
    ].sort((a, b) => a.date.localeCompare(b.date));
    persist(next);
    setInputValue("");
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function handleDelete(date: string) {
    persist(entries.filter((e) => e.date !== date));
  }

  // Build chart data: projected monthly interpolation + actual entries
  const chartData = useMemo(() => {
    if (yearlyProjection.length === 0) return [];

    // Build a monthly projected lookup by "age-year offset"
    // We'll just plot the yearly projected points + actual points on a common age axis
    const projByAge = new Map(yearlyProjection.map((p) => [p.age, p.assets]));

    // Collect all ages we need to show (from entries + all projected)
    const startDate = entries.length > 0 ? entries[0].date : null;
    const entryByAge = new Map<number, number>();
    if (startDate) {
      entries.forEach((e) => {
        const monthOffset = monthsBetween(startDate, e.date);
        const age = currentAge + monthOffset / 12;
        const roundedAge = Math.round(age * 10) / 10;
        entryByAge.set(roundedAge, e.actualAssets);
      });
    }

    return yearlyProjection.map((p) => ({
      age: p.age,
      projected: p.assets,
      actual: projByAge.has(p.age) ? (entryByAge.get(p.age) ?? null) : null,
    }));
  }, [yearlyProjection, entries, currentAge]);

  // Compute ahead/behind status from most recent entry
  const status = useMemo(() => {
    if (entries.length === 0) return null;
    const latest = entries[entries.length - 1];
    const monthsFromStart = monthsBetween(entries[0].date, latest.date);
    const ageAtLatest = currentAge + monthsFromStart / 12;

    // Find projected value closest to this age
    const sorted = [...yearlyProjection].sort(
      (a, b) => Math.abs(a.age - ageAtLatest) - Math.abs(b.age - ageAtLatest)
    );
    const closestProj = sorted[0];
    if (!closestProj) return null;

    const diff = latest.actualAssets - closestProj.assets;
    const diffPct = closestProj.assets > 0 ? (diff / closestProj.assets) * 100 : 0;

    // Estimate months ahead/behind
    // simple: diff / (monthly savings rate implied by projection slope)
    const yearlyGrowth = yearlyProjection.length > 1
      ? (yearlyProjection[1].assets - yearlyProjection[0].assets) / 12
      : 0;
    const monthsAheadBehind = yearlyGrowth > 0 ? Math.round(diff / yearlyGrowth) : 0;

    return { diff, diffPct, monthsAheadBehind, latestDate: latest.date, actual: latest.actualAssets };
  }, [entries, yearlyProjection, currentAge]);

  const now = new Date();
  const currentMonthLabel = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-white">进度追踪</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          记录每月实际资产，对比{label}路径预测，看你超前还是落后
        </p>
      </div>

      {/* Record this month */}
      <div className="rounded-xl bg-slate-800 border border-slate-700 px-4 py-4">
        <p className="text-xs text-slate-400 mb-3 font-medium">记录本月资产（{currentMonthLabel}）</p>
        <div className="flex gap-2">
          <input
            type="number"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="输入当前总资产，例：85000"
            className="flex-1 rounded-lg bg-slate-700 border border-slate-600 px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={handleRecord}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition"
          >
            {saved ? "已保存 ✓" : "记录"}
          </button>
        </div>
        <p className="text-[10px] text-slate-600 mt-2">包含所有账户（SRS + CPF + IBKR + 银行存款），每月记录一次即可</p>
      </div>

      {/* Status summary */}
      {status && (
        <div className={`rounded-xl border px-4 py-3 ${
          status.diff >= 0 ? "border-green-800 bg-green-900/10" : "border-yellow-800 bg-yellow-900/10"
        }`}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <p className={`text-sm font-semibold ${status.diff >= 0 ? "text-green-400" : "text-yellow-400"}`}>
                {status.diff >= 0
                  ? `领先计划 ${fmt(status.diff)} （+${status.diffPct.toFixed(1)}%）`
                  : `落后计划 ${fmt(Math.abs(status.diff))} （${status.diffPct.toFixed(1)}%）`}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {Math.abs(status.monthsAheadBehind) > 0
                  ? `相当于${status.diff >= 0 ? "提前" : "延迟"} ${Math.abs(status.monthsAheadBehind)} 个月达到里程碑`
                  : "基本按计划进行"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500">{status.latestDate} 实际值</p>
              <p className="text-base font-bold text-white">{fmt(status.actual)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Chart */}
      {chartData.length > 0 && entries.length > 0 && (
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="age" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={(v) => fmt(v)} width={68} />
            <Tooltip
              content={({ active, payload, label: age }) =>
                active && payload?.length ? (
                  <div className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs">
                    <p className="text-slate-400 mb-1">年龄 {age}</p>
                    {payload.map((p) => p.value != null && (
                      <p key={p.name as string} style={{ color: p.color as string }}>
                        {p.name === "projected" ? "计划" : "实际"}: {fmt(p.value as number)}
                      </p>
                    ))}
                  </div>
                ) : null
              }
            />
            <Legend
              formatter={(v) => v === "projected" ? `${label}路径预测` : "实际资产"}
              wrapperStyle={{ fontSize: 11, color: "#94a3b8" }}
            />
            <Line type="monotone" dataKey="projected" stroke={color} strokeWidth={2} dot={false} strokeDasharray="5 3" strokeOpacity={0.6} />
            <Line type="monotone" dataKey="actual" stroke="#ffffff" strokeWidth={2.5}
              dot={{ fill: "#fff", r: 4 }} connectNulls={false} />
          </LineChart>
        </ResponsiveContainer>
      )}

      {entries.length === 0 && (
        <div className="rounded-xl bg-slate-800/40 px-4 py-8 text-center text-slate-500 text-xs">
          还没有记录。每月记录一次资产后，这里会显示你的实际进度 vs 计划路径。
        </div>
      )}

      {/* History */}
      {entries.length > 0 && (
        <div>
          <p className="text-xs text-slate-500 mb-2 font-medium">历史记录</p>
          <div className="flex flex-col gap-1.5">
            {[...entries].reverse().map((e) => (
              <div key={e.date} className="flex items-center justify-between rounded-lg bg-slate-800 px-3 py-2">
                <span className="text-xs text-slate-400 font-mono">{e.date}</span>
                <span className="text-sm font-bold text-white">{fmt(e.actualAssets)}</span>
                <button onClick={() => handleDelete(e.date)}
                  className="text-[10px] text-slate-600 hover:text-red-400 transition">删除</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
