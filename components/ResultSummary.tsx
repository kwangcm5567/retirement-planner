"use client";

import { PathResult, RetirementResult, RetirementInputs, fmt, pct, getSalaryMeta } from "@/lib/retirement";

const riskColor: Record<string, string> = {
  低: "text-blue-400",
  中: "text-green-400",
  高: "text-yellow-400",
  极高: "text-red-400",
};

function SalaryBadge({ path, expenses }: { path: PathResult; expenses: number }) {
  const sb = path.salaryBreakdown;
  if (!sb) return null;
  const meta = getSalaryMeta(sb.verdict);
  if (sb.verdict === "free") return null;
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${meta.bg}`}>
      <div className="flex items-center justify-between mb-1">
        <span className={`text-xs font-semibold ${meta.color}`}>{meta.label}</span>
        <span className={`text-xs font-mono ${meta.color}`}>储蓄率 {pct(sb.savingsRate)}</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-700 overflow-hidden mb-1.5">
        <div
          className="h-full rounded-full"
          style={{
            width: `${Math.min(sb.savingsRate * 100, 100)}%`,
            backgroundColor: meta.color.replace("text-", "").includes("red") ? "#f87171"
              : meta.color.includes("orange") ? "#fb923c"
              : meta.color.includes("yellow") ? "#fbbf24"
              : meta.color.includes("emerald") ? "#34d399"
              : "#4ade80",
          }}
        />
      </div>
      {sb.verdict !== "impossible" ? (
        <p className="text-xs text-slate-400">
          税后到手 <span className="text-white font-medium">{fmt(sb.takeHome)}</span>，存完后每月剩{" "}
          <span className="text-white font-medium">{fmt(Math.max(sb.monthlyLeftover, 0))}</span> （其中支出 {fmt(expenses)}）
        </p>
      ) : (
        <p className="text-xs text-slate-400">扣 CPF 后到手 {fmt(sb.takeHome)}，付完每月支出 {fmt(expenses)} 后不够存这个数目</p>
      )}
    </div>
  );
}

function PathCard({
  path,
  isRecommended,
  expenses,
}: {
  path: PathResult;
  expenses: number;
  isRecommended: boolean;
}) {
  const alreadyReached = path.monthlySavingsNeeded === 0;

  return (
    <div
      className={`rounded-2xl border p-5 flex flex-col gap-3 relative ${
        isRecommended
          ? "bg-slate-900 border-blue-700 ring-1 ring-blue-700/50"
          : path.feasible
          ? "bg-slate-900 border-slate-700"
          : "bg-slate-950 border-slate-800 opacity-55"
      }`}
    >
      {isRecommended && (
        <span className="absolute top-3 right-3 text-[10px] font-semibold bg-blue-600 text-white px-2 py-0.5 rounded-full">
          推荐
        </span>
      )}

      {/* Header */}
      <div className="flex items-center gap-2 flex-wrap pr-12">
        <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: path.color }} />
        <span className="font-semibold text-white text-base">{path.label}</span>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full bg-slate-800 ${riskColor[path.risk]}`}>
          风险: {path.risk}
        </span>
        <span className="text-slate-500 text-xs font-mono ml-auto">
          {(path.annualReturn * 100).toFixed(0)}% / yr
        </span>
      </div>

      {/* Strategy */}
      <div className="text-xs text-slate-400 leading-relaxed">
        <span className="text-slate-300">{path.description}</span>
        <br />
        {path.examples}
      </div>

      {alreadyReached ? (
        <div className="rounded-xl bg-green-900/30 border border-green-800 px-4 py-3 text-green-400 text-sm font-medium">
          当前资产 + 收益率已足够，无需额外储蓄
        </div>
      ) : (
        <>
          {/* Monthly savings needed */}
          <div className="rounded-xl bg-slate-800 px-4 py-3">
            <p className="text-xs text-slate-500 mb-0.5">每月需存入（第一年）</p>
            <p className="text-2xl font-bold" style={{ color: path.color }}>
              {fmt(path.monthlySavingsNeeded)}
            </p>
          </div>

          {/* Salary feasibility */}
          <SalaryBadge path={path} expenses={expenses} />

          {/* Required annual income */}
          <div>
            <p className="text-xs text-slate-500 mb-1.5">对应所需年收入（按储蓄率）</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { rate: "50%", value: path.annualIncomeNeeded50pct },
                { rate: "40%", value: path.annualIncomeNeeded40pct },
                { rate: "30%", value: path.annualIncomeNeeded30pct },
              ].map(({ rate, value }) => (
                <div key={rate} className="rounded-lg bg-slate-800 px-3 py-2 text-center">
                  <p className="text-xs text-slate-500">存 {rate}</p>
                  <p className="text-sm font-semibold text-white">{fmt(value)}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {!path.feasible && (
        <p className="text-xs text-red-400">扣掉 CPF 和每月支出后存不起这个数目，建议减少支出、提高收入或延后退休</p>
      )}
    </div>
  );
}

export default function ResultSummary({
  result,
  inputs,
}: {
  result: RetirementResult;
  inputs: RetirementInputs;
}) {
  return (
    <div className="flex flex-col gap-6">
      {/* Target overview */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <h2 className="text-lg font-semibold text-white mb-3">你的退休目标</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="退休年龄" value={`${inputs.retirementAge} 岁`} />
          <Stat label="剩余时间" value={`${result.yearsToRetirement} 年`} />
          <Stat label="月被动收入目标" value={fmt(inputs.monthlyPassiveIncome)} />
          <Stat label="所需总资产（含通胀·4% SWR）" value={fmt(result.targetNestEgg)} accent />
        </div>
        {(inputs.propertyValue ?? 0) > 0 && (() => {
          const equity = (inputs.propertyValue ?? 0) - (inputs.propertyLoan ?? 0);
          const totalNetWorth = inputs.currentAssets + equity;
          return (
            <div className="mt-3 rounded-xl bg-slate-800 px-4 py-3 grid grid-cols-3 gap-3">
              <div>
                <p className="text-[10px] text-slate-500">房产现值</p>
                <p className="text-sm font-bold text-white">{fmt(inputs.propertyValue ?? 0)}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">房产净值（扣贷款）</p>
                <p className={`text-sm font-bold ${equity >= 0 ? "text-green-400" : "text-red-400"}`}>{fmt(equity)}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">总净资产（含房产）</p>
                <p className="text-sm font-bold text-purple-400">{fmt(totalNetWorth)}</p>
              </div>
            </div>
          );
        })()}
        {inputs.monthlySalary > 0 && (
          <p className="text-xs text-slate-500 mt-3">
            当前月薪 {fmt(inputs.monthlySalary)}，年收入约 {fmt(inputs.monthlySalary * 12)}。
            下方储蓄率和剩余均基于<span className="text-white">扣除 CPF 员工部分后的到手金额</span>计算。
          </p>
        )}
        {!inputs.monthlySalary && (
          <p className="text-xs text-slate-500 mt-3">
            4% 安全提款率：每年取出不超过 4%，理论上资产永不耗尽。填入月薪可查看每条路径的储蓄可行性。
          </p>
        )}
      </div>

      {/* Path cards */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <h2 className="text-lg font-semibold text-white">四条路径对比</h2>
          {result.recommendedPathKey && (
            <span className="text-xs text-slate-500">蓝色高亮是扣掉支出后存得起、风险最低的路径</span>
          )}
        </div>
        <div className="rounded-xl bg-slate-800/50 border border-slate-700 px-4 py-3 text-xs text-slate-400 mb-4 leading-relaxed">
          <p className="text-slate-200 font-medium mb-1">如何选择路径？</p>
          <ul className="space-y-1">
            <li><span className="text-blue-400 font-medium">保守</span> — 适合不想主动选股、想稳稳积累的人。80% 指数 ETF，波动小但需要存更多。</li>
            <li><span className="text-green-400 font-medium">稳健</span> — 适合大多数人的起点。部分精选成长股 + 指数，储蓄压力中等。</li>
            <li><span className="text-yellow-400 font-medium">激进</span> — 适合有时间研究个股、能承受短期大幅回撤的人。收益高但需要纪律。</li>
            <li><span className="text-red-400 font-medium">极激进</span> — 包含杠杆/期权，历史回报极高但随时可能亏损 50%+。非专业人士慎用。</li>
          </ul>
          <p className="mt-2 text-slate-500">建议：先按<span className="text-white"> 推荐路径 </span>执行 3–6 个月，熟悉节奏后再考虑调整。</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {result.paths.map((path) => (
            <PathCard
              key={path.key}
              path={path}
              expenses={inputs.monthlyExpenses ?? 0}
              isRecommended={path.key === result.recommendedPathKey}
            />
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-600 text-center pb-2">
        * 目标资产已按 3% 年通胀调整为退休时名义金额。储蓄率基于税后到手计算（扣除 CPF 员工部分）。激进路径历史上可实现但波动极大，过去表现不代表未来。
      </p>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl bg-slate-800 px-3 py-3">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className={`text-base font-bold ${accent ? "text-purple-400" : "text-white"}`}>{value}</p>
    </div>
  );
}
