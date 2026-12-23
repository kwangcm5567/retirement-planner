"use client";

import { useState, Fragment } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer,
} from "recharts";
import type { AchievableResult, AchievablePath } from "@/lib/retirement";
import { PATHS, fmt } from "@/lib/retirement";
import { DEFAULT_LIVING_COST } from "@/lib/cashFlow";

const riskColor: Record<string, string> = {
  低: "text-blue-400", 中: "text-green-400", 高: "text-yellow-400", 极高: "text-red-400",
};

// ── Matrix cell ───────────────────────────────────────────────────────────────
function Cell({
  path, isSweet, onClick,
}: {
  path: AchievablePath;
  isSweet: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full rounded-xl px-1 md:px-2 py-2.5 text-center transition border cursor-pointer ${
        isSweet
          ? "border-transparent"
          : "border-slate-800 bg-slate-900 hover:border-slate-600"
      }`}
      style={isSweet ? { borderColor: path.color, backgroundColor: `${path.color}18` } : {}}
    >
      {isSweet && (
        <div className="text-[9px] font-bold mb-1" style={{ color: path.color }}>★ 推荐</div>
      )}
      <p className="text-xs md:text-base font-bold text-white leading-none">{fmt(path.monthlyPassiveIncome)}</p>
      <p className="text-[10px] text-slate-500 mt-0.5">/月</p>
    </button>
  );
}

// ── Growth chart for selected scenario ───────────────────────────────────────
function ScenarioChart({
  path, currentAge,
}: {
  path: AchievablePath; currentAge: number;
}) {
  const data = path.yearlyProjection;
  const target = path.finalAssets;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="achieveGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={path.color} stopOpacity={0.2} />
            <stop offset="95%" stopColor={path.color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis dataKey="age" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }} />
        <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }}
          tickFormatter={(v) => fmt(v)} width={68} />
        <Tooltip
          content={({ active, payload, label: age }) =>
            active && payload?.length ? (
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs">
                <p className="text-slate-400 mb-1">年龄 {age}</p>
                <p style={{ color: path.color }}>{fmt(payload[0].value as number)}</p>
              </div>
            ) : null
          }
        />
        <ReferenceLine y={target} stroke={path.color} strokeDasharray="6 3"
          label={{ value: "退休目标", fill: path.color, fontSize: 11 }} />
        <Area type="monotone" dataKey="assets" stroke={path.color}
          strokeWidth={2} fill="url(#achieveGrad)" dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
interface Props {
  result: AchievableResult;
  monthlySalary: number;
  livingAssumed: boolean;
  currentAge: number;
  retirementAge: number;
  currentAssets: number;
}

export default function AchievableResult({
  result, monthlySalary, livingAssumed, currentAge, retirementAge,
}: Props) {
  const { sweet } = result;
  const [picked, setPicked] = useState<{ savingsRate: number; pathKey: string } | null>(null);
  const pickedScenario = result.scenarios.find((s) => s.savingsRate === picked?.savingsRate);
  const selected = picked && pickedScenario
    ? picked
    : { savingsRate: sweet.savingsRate, pathKey: sweet.path.key as string };
  const selectedScenario = result.scenarios.find((s) => s.savingsRate === selected.savingsRate)!;
  const selectedPath = selectedScenario.paths.find((p) => p.key === selected.pathKey)!;

  // CPF employee deduction = gross salary - take-home
  const cpfDeduction = Math.max(0, monthlySalary - sweet.takeHome);

  return (
    <div className="flex flex-col gap-5">

      {/* ── Hero: best recommendation ── */}
      <div
        className="rounded-2xl border p-5"
        style={{ borderColor: sweet.path.color, backgroundColor: `${sweet.path.color}10` }}
      >
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-1"
              style={{ color: sweet.path.color }}>
              ✦ 按你的支出，推荐方案
            </p>
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-4xl font-bold text-white">
                {fmt(sweet.path.monthlyPassiveIncome)}
              </span>
              <span className="text-slate-400 text-sm">/月 被动收入</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              退休资产 {fmt(sweet.path.finalAssets)} · 4% SWR
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 mb-1">退休年龄</p>
            <p className="text-2xl font-bold text-white">{retirementAge} 岁</p>
            <p className="text-xs text-slate-500">{result.yearsToRetirement} 年后</p>
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-slate-900/60 px-4 py-3 text-xs text-slate-300 leading-relaxed">
          {sweet.rationale}
        </div>
        {monthlySalary > 0 && result.availableForSavings <= 0 && (
          <div className="mt-3 rounded-xl border border-red-800 bg-red-900/20 px-4 py-3 text-xs text-red-300">
            <span className="font-bold text-red-200">目前没有钱可以存：</span>
            每月支出 {fmt(result.monthlyExpenses)}，到手 {fmt(sweet.takeHome)}
            {result.availableForSavings < 0 && `，每月超支 ${fmt(-result.availableForSavings)}`}。
            上面的数字只算现有资产的增长，没有扣掉超支的部分，实际会更少。需要先减少支出或增加收入。
          </div>
        )}
        {livingAssumed && (
          <p className="mt-2 text-[11px] text-slate-500">
            你没有填日常生活开销，暂时按 {fmt(DEFAULT_LIVING_COST)}/月估算。
          </p>
        )}

        {/* CPF-aware salary breakdown — 手机 2 列，宽屏 5 列 */}
        <div className="mt-3 grid grid-cols-2 md:grid-cols-5 gap-2">
          <div className="rounded-lg bg-slate-900/60 px-3 py-2 text-center">
            <p className="text-[10px] text-slate-500 mb-0.5">税前月薪</p>
            <p className="text-sm font-bold text-white">{fmt(monthlySalary)}</p>
          </div>
          <div className="rounded-lg bg-slate-900/60 px-3 py-2 text-center">
            <p className="text-[10px] text-slate-500 mb-0.5">CPF 员工扣款</p>
            <p className="text-sm font-bold text-red-400">-{fmt(cpfDeduction)}</p>
          </div>
          <div className="rounded-lg bg-slate-900/60 px-3 py-2 text-center">
            <p className="text-[10px] text-slate-500 mb-0.5">每月支出</p>
            <p className="text-sm font-bold text-red-400">-{fmt(result.monthlyExpenses)}</p>
          </div>
          <div className="rounded-lg bg-slate-900/60 px-3 py-2 text-center">
            <p className="text-[10px] text-slate-500 mb-0.5">每月存入（税后{Math.round(sweet.savingsRate * 100)}%）</p>
            <p className="text-sm font-bold" style={{ color: sweet.path.color }}>
              {fmt(sweet.monthlySavings)}
            </p>
          </div>
          <div className="rounded-lg bg-slate-900/60 px-3 py-2 text-center col-span-2 md:col-span-1">
            <p className="text-[10px] text-slate-500 mb-0.5">还剩缓冲</p>
            <p className="text-sm font-bold text-white">{fmt(Math.max(0, sweet.monthlyLeftover - result.monthlyExpenses))}</p>
          </div>
        </div>
      </div>

      {/* ── Interactive matrix ── */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-semibold text-white">完整方案矩阵</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              点击任意格子查看该方案的详细增长曲线
            </p>
          </div>
          <p className="text-xs text-slate-600">税后储蓄率 × 投资路径</p>
        </div>
        <div className="rounded-xl bg-slate-800/50 px-3 py-2 text-xs text-slate-500 mb-4 leading-relaxed">
          <span className="text-slate-300">如何读这张表：</span>横轴是投资路径（越右越激进），纵轴是<span className="text-yellow-300">税后到手储蓄率</span>（扣除 CPF 员工部分后的比例，越下存越多）。格子里的数字是退休后每月被动收入。<span className="text-yellow-300">★ 推荐</span>是扣掉你的支出后存得起的最高一档，配「稳健」路径（每年 9%）。灰色的行标注「存不起」，代表超过你每月能存的 {fmt(Math.max(0, result.availableForSavings))}。
        </div>

        {/* Header row */}
        <div className="grid gap-2" style={{ gridTemplateColumns: "56px repeat(4, minmax(0, 1fr))" }}>
          <div />
          {PATHS.map((p) => (
            <div key={p.key} className="text-center">
              <span
                className="text-xs font-semibold px-2 py-1 rounded-lg"
                style={{ color: p.color, backgroundColor: `${p.color}18` }}
              >
                {p.label}
              </span>
            </div>
          ))}

          {result.scenarios.map((scenario) => (
            <Fragment key={scenario.savingsRate}>
              <div className="flex flex-col items-center justify-center">
                <p className="text-xs font-bold text-white">{Math.round(scenario.savingsRate * 100)}%</p>
                <p className="text-[10px] text-slate-600">
                  存{fmt(scenario.monthlySavings)}
                </p>
                {!scenario.affordable && (
                  <p className="text-[10px] text-red-400">存不起</p>
                )}
              </div>
              {PATHS.map((pathDef) => {
                const path = scenario.paths.find((p) => p.key === pathDef.key)!;
                const isSweet =
                  scenario.savingsRate === sweet.savingsRate &&
                  path.key === sweet.path.key;
                const isSelected =
                  scenario.savingsRate === selected.savingsRate &&
                  path.key === selected.pathKey;
                return (
                  <div
                    key={`${scenario.savingsRate}-${pathDef.key}`}
                    className={`${isSelected && !isSweet ? "ring-1 ring-slate-500 rounded-xl" : ""} ${scenario.affordable ? "" : "opacity-35"}`}
                  >
                    <Cell
                      path={path}
                      isSweet={isSweet}
                      onClick={() =>
                        setPicked({ savingsRate: scenario.savingsRate, pathKey: path.key })
                      }
                    />
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      {/* ── Selected scenario detail ── */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-1">
          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: selectedPath.color }} />
          <h3 className="text-base font-semibold text-white">
            {selectedPath.label} 路径 · 税后储蓄率 {Math.round(selected.savingsRate * 100)}%
          </h3>
          <span className={`text-xs ml-1 ${riskColor[selectedPath.risk]}`}>
            风险：{selectedPath.risk}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-3 mb-4 mt-3">
          <div className="rounded-xl bg-slate-800 px-3 py-2.5 text-center">
            <p className="text-[10px] text-slate-500 mb-0.5">月存入</p>
            <p className="text-base font-bold" style={{ color: selectedPath.color }}>
              {fmt(selectedScenario.monthlySavings)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-800 px-3 py-2.5 text-center">
            <p className="text-[10px] text-slate-500 mb-0.5">退休资产</p>
            <p className="text-base font-bold text-white">{fmt(selectedPath.finalAssets)}</p>
          </div>
          <div className="rounded-xl bg-slate-800 px-3 py-2.5 text-center">
            <p className="text-[10px] text-slate-500 mb-0.5">月被动收入</p>
            <p className="text-base font-bold text-green-400">
              {fmt(selectedPath.monthlyPassiveIncome)}
            </p>
          </div>
        </div>
        <ScenarioChart
          path={selectedPath}
          currentAge={currentAge}
        />
        <p className="text-xs text-slate-600 mt-2">
          扣 CPF 后到手 {fmt(selectedScenario.takeHome)} · {selectedScenario.affordable
            ? `付完支出后还剩 ${fmt(Math.max(0, selectedScenario.monthlyLeftover - result.monthlyExpenses))}/月`
            : `比你能存的多 ${fmt(selectedScenario.monthlySavings - Math.max(0, result.availableForSavings))}/月，存不起`} ·
          年化收益率 {(selectedPath.annualReturn * 100).toFixed(0)}%
        </p>
      </div>

      {/* ── Guidance when sweet spot feels unaffordable ── */}
      <div className="rounded-2xl border border-slate-700 bg-slate-900 p-5">
        <p className="text-sm font-semibold text-white mb-3">如果推荐方案的储蓄压力太大……</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-400">
          <div className="rounded-xl bg-slate-800 px-3 py-3">
            <p className="text-slate-200 font-medium mb-1">① 延长退休年龄</p>
            <p>多工作 3–5 年，复利时间大幅增加。例：35岁退休改45岁，相同储蓄率下月收入可能翻倍以上。</p>
            <p className="mt-2 text-slate-500">→ 回到表单修改「目标退休年龄」</p>
          </div>
          <div className="rounded-xl bg-slate-800 px-3 py-3">
            <p className="text-slate-200 font-medium mb-1">② 从低储蓄率起步</p>
            <p>先从比推荐低一档开始，形成习惯后再慢慢提高，更容易坚持。</p>
            <p className="mt-2 text-slate-500">→ 点击矩阵里较低的储蓄率查看结果</p>
          </div>
          <div className="rounded-xl bg-slate-800 px-3 py-3">
            <p className="text-slate-200 font-medium mb-1">③ 降低收入目标</p>
            <p>退休初期有 CPF LIFE 月金和其他收入补充，投资组合不需要覆盖全部生活费。去「收入」页面叠加其他来源。</p>
            <p className="mt-2 text-slate-500">→ 切换到「收入」标签页</p>
          </div>
        </div>
      </div>
    </div>
  );
}
