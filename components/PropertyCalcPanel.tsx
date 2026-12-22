"use client";

import { useState, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer,
} from "recharts";
import {
  calculatePropertyPurchase,
  computeBuyTiming,
  type PropertyCalcInputs,
} from "@/lib/propertyCalc";
import { fmt } from "@/lib/retirement";

const LS_KEY = "propertyCalcData";

function getSaved(): Partial<Saved> {
  if (typeof window === "undefined") return {};
  try {
    const s = localStorage.getItem(LS_KEY);
    return s ? JSON.parse(s) : {};
  } catch { return {}; }
}

type Saved = {
  purchasePrice: number;
  currentOA: number;
  loanTenureYears: number;
  annualInterestRate: number;
  citizenshipStatus: "citizen" | "pr" | "foreigner";
  propertyCount: 1 | 2 | 3;
};

function persist(vals: Partial<Saved>) {
  try {
    const prev = getSaved();
    localStorage.setItem(LS_KEY, JSON.stringify({ ...prev, ...vals }));
  } catch { /* ignore */ }
}

function Row({
  label, value, sub, accent, warn, indent,
}: {
  label: string; value: string; sub?: string;
  accent?: boolean; warn?: boolean; indent?: boolean;
}) {
  return (
    <div className={`flex items-start justify-between py-2 ${indent ? "pl-4" : ""} border-b border-slate-800/60 last:border-0`}>
      <div>
        <p className={`text-xs ${indent ? "text-slate-400" : "text-slate-300"}`}>{label}</p>
        {sub && <p className="text-[10px] text-slate-600 mt-0.5">{sub}</p>}
      </div>
      <span className={`text-sm font-semibold ml-4 text-right ${warn ? "text-red-400" : accent ? "text-green-400" : "text-white"}`}>
        {value}
      </span>
    </div>
  );
}

interface Props {
  age: number;
  monthlySalary: number;
}

export default function PropertyCalcPanel({ age, monthlySalary }: Props) {
  const saved = useMemo(() => getSaved(), []);

  const [purchasePrice, setPurchasePrice] = useState(saved.purchasePrice ?? 1_500_000);
  const [currentOA, setCurrentOA] = useState(saved.currentOA ?? 0);
  const [loanTenure, setLoanTenure] = useState(saved.loanTenureYears ?? 25);
  const [interestRate, setInterestRate] = useState(saved.annualInterestRate ?? 0.035);
  const [citizenship, setCitizenship] = useState<"citizen" | "pr" | "foreigner">(saved.citizenshipStatus ?? "citizen");
  const [propCount, setPropCount] = useState<1 | 2 | 3>(saved.propertyCount ?? 1);

  function update<K extends keyof Saved>(key: K, val: Saved[K]) {
    persist({ [key]: val });
  }

  const inputs: PropertyCalcInputs | null = useMemo(() => {
    if (!purchasePrice || purchasePrice <= 0) return null;
    return {
      purchasePrice,
      currentOA,
      age,
      monthlySalary,
      loanTenureYears: loanTenure,
      annualInterestRate: interestRate,
      citizenshipStatus: citizenship,
      propertyCount: propCount,
    };
  }, [purchasePrice, currentOA, age, monthlySalary, loanTenure, interestRate, citizenship, propCount]);

  const result = useMemo(() => inputs ? calculatePropertyPurchase(inputs) : null, [inputs]);
  const timing = useMemo(() => inputs ? computeBuyTiming(inputs) : null, [inputs]);

  const inputCls = "rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-full";

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-white">买房计算器</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          新加坡私宅银行贷款规则 · 首付现金/OA分摊 · BSD/ABSD · TDSR · 月供占比
        </p>
      </div>

      {/* ── Inputs ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">房产价格 (SGD)</label>
          <input type="number" value={purchasePrice} className={inputCls} placeholder="1500000"
            onChange={(e) => { setPurchasePrice(Number(e.target.value)); update("purchasePrice", Number(e.target.value)); }} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">当前 CPF OA 余额 (SGD)</label>
          <input type="number" value={currentOA} className={inputCls} placeholder="0"
            onChange={(e) => { setCurrentOA(Number(e.target.value)); update("currentOA", Number(e.target.value)); }} />
          <span className="text-[10px] text-slate-600">可从 myCPF 查看</span>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">贷款年限</label>
          <input type="number" value={loanTenure} min={5} max={30} className={inputCls}
            onChange={(e) => { setLoanTenure(Number(e.target.value)); update("loanTenureYears", Number(e.target.value)); }} />
          <span className="text-[10px] text-slate-600">最长 30 年（且不超过 65 岁）</span>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">年利率（如 3.5 = 3.5%）</label>
          <input type="number" value={interestRate * 100} step={0.1} className={inputCls}
            onChange={(e) => { const v = Number(e.target.value) / 100; setInterestRate(v); update("annualInterestRate", v); }} />
          <span className="text-[10px] text-slate-600">当前浮动利率约 3–4%，固定期约 3.3%</span>
        </div>
      </div>

      {/* Citizenship & property count */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">身份（影响 ABSD）</label>
          <div className="flex rounded-xl overflow-hidden border border-slate-700">
            {(["citizen", "pr", "foreigner"] as const).map((s, i) => (
              <button key={s} type="button"
                onClick={() => { setCitizenship(s); update("citizenshipStatus", s); }}
                className={`flex-1 py-2 text-xs font-semibold transition ${i > 0 ? "border-l border-slate-700" : ""} ${
                  citizenship === s ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-400 hover:text-white"
                }`}>
                {s === "citizen" ? "公民" : s === "pr" ? "PR" : "外籍"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">第几套房（影响 ABSD）</label>
          <div className="flex rounded-xl overflow-hidden border border-slate-700">
            {([1, 2, 3] as const).map((n, i) => (
              <button key={n} type="button"
                onClick={() => { setPropCount(n); update("propertyCount", n); }}
                className={`flex-1 py-2 text-xs font-semibold transition ${i > 0 ? "border-l border-slate-700" : ""} ${
                  propCount === n ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-400 hover:text-white"
                }`}>
                第{n === 3 ? "3+" : n}套
              </button>
            ))}
          </div>
        </div>
      </div>

      {result && (
        <>
          {/* TDSR warning */}
          {result.tdsrBreached && (
            <div className="rounded-xl border border-red-800 bg-red-900/20 px-4 py-3 text-xs text-red-300">
              <span className="font-bold text-red-200">⚠ TDSR 超标：</span> 月供 {fmt(result.monthlyMortgage)} 占税前月薪 {(result.tdsrPct * 100).toFixed(0)}%，超过银行上限 55%。贷款申请可能被拒，需要降低贷款额或提高收入。
            </div>
          )}

          {/* ── Summary cards ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              {
                label: "需准备现金（首付+印花）",
                value: fmt(result.totalCashUpfront),
                sub: `首付现金 ${fmt(result.minCashDP + result.cashForDP)} + 印花税 ${fmt(result.totalStampDuty)}`,
                warn: false,
              },
              {
                label: "每月还款",
                value: fmt(result.monthlyMortgage),
                sub: `现金 ${fmt(result.monthlyFromCash)} + OA ${fmt(result.monthlyFromOA)}`,
                warn: result.tdsrBreached,
              },
              {
                label: "TDSR（占税前月薪）",
                value: `${(result.tdsrPct * 100).toFixed(1)}%`,
                sub: `银行上限 55%${result.tdsrBreached ? " ⚠ 超标" : " ✓"}`,
                warn: result.tdsrBreached,
              },
              {
                label: "月供现金占到手收入",
                value: `${(result.mortgageTakeHomePct * 100).toFixed(1)}%`,
                sub: `到手 ${fmt(result.takeHome)}/月，还款现金 ${fmt(result.monthlyFromCash)}/月`,
                warn: result.mortgageTakeHomePct > 0.5,
              },
            ].map((s) => (
              <div key={s.label} className={`rounded-xl px-3 py-3 ${s.warn ? "bg-red-900/20 border border-red-800" : "bg-slate-800"}`}>
                <p className="text-[10px] text-slate-500 mb-1 leading-tight">{s.label}</p>
                <p className={`text-base font-bold ${s.warn ? "text-red-400" : "text-white"}`}>{s.value}</p>
                <p className="text-[10px] text-slate-600 mt-0.5 leading-tight">{s.sub}</p>
              </div>
            ))}
          </div>

          {/* ── Down payment breakdown ── */}
          <div className="rounded-xl bg-slate-800/60 border border-slate-700 px-4 py-2">
            <p className="text-xs font-semibold text-slate-400 mb-1">首付明细（银行贷款 LTV 75%）</p>
            <Row label="房产价格" value={fmt(result.purchasePrice)} />
            <Row label="银行贷款（75%）" value={fmt(result.loanAmount)} indent />
            <Row label="首付合计（25%）" value={fmt(result.minCashDP + result.remainingDP)} indent />
            <Row label="最低现金首付（5%）" value={fmt(result.minCashDP)} indent sub="银行强制现金" />
            <Row
              label="剩余首付（20%）"
              value={fmt(result.remainingDP)}
              indent
              sub={result.oaUsedForDP > 0
                ? `OA 支付 ${fmt(result.oaUsedForDP)}${result.cashForDP > 0 ? `，不足部分现金补 ${fmt(result.cashForDP)}` : " ✓ 全覆盖"}`
                : "OA 余额不足，全部现金支付"}
            />
          </div>

          {/* ── Stamp duty breakdown ── */}
          <div className="rounded-xl bg-slate-800/60 border border-slate-700 px-4 py-2">
            <p className="text-xs font-semibold text-slate-400 mb-1">印花税明细</p>
            <Row label="BSD（买家印花税）" value={fmt(result.bsd)} />
            <Row
              label={`ABSD（额外印花税，${citizenship === "citizen" ? "公民" : citizenship === "pr" ? "PR" : "外籍"}第${propCount}套）`}
              value={fmt(result.absd)}
              warn={result.absd > 0}
            />
            <Row label="印花税合计" value={fmt(result.totalStampDuty)} />
          </div>

          {/* ── Monthly payment breakdown ── */}
          <div className="rounded-xl bg-slate-800/60 border border-slate-700 px-4 py-2">
            <p className="text-xs font-semibold text-slate-400 mb-1">月供资金来源</p>
            <Row label="月供总额" value={fmt(result.monthlyMortgage)} />
            <Row
              label="OA 支付部分"
              value={fmt(result.monthlyFromOA)}
              indent
              accent={result.monthlyFromOA > 0}
              sub={`月度 OA 新增贡献 ${fmt(result.monthlyOAContrib)}`}
            />
            <Row
              label="现金支付部分"
              value={fmt(result.monthlyFromCash)}
              indent
              warn={result.mortgageTakeHomePct > 0.5}
              sub={`占到手工资 ${(result.mortgageTakeHomePct * 100).toFixed(0)}%`}
            />
          </div>

          {/* ── OA balance projection ── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-slate-300">OA 余额预测（贷款期间）</p>
              <p className="text-[10px] text-slate-500">
                {result.monthsOASustains !== null
                  ? `第 ${result.monthsOASustains} 个月 OA 耗尽，之后全额现金还款`
                  : "OA 贷款期间不会耗尽 ✓"}
              </p>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart
                data={result.oaProjection.filter((_, i) => i % 6 === 0)}
                margin={{ top: 4, right: 8, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="month" stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickFormatter={(v) => `${v}月`} />
                <YAxis stroke="#475569" tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v) => fmt(v)} width={68} />
                <Tooltip
                  content={({ active, payload, label }) =>
                    active && payload?.length ? (
                      <div className="bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs">
                        <p className="text-slate-400 mb-1">第 {label} 个月</p>
                        <p className="text-blue-400">OA 余额: {fmt(payload[0].value as number)}</p>
                      </div>
                    ) : null
                  }
                />
                {result.oaAfterDP > 0 && (
                  <ReferenceLine y={0} stroke="#f87171" strokeDasharray="4 2"
                    label={{ value: "OA=0", fill: "#f87171", fontSize: 10 }} />
                )}
                <Line type="monotone" dataKey="balance" stroke="#60a5fa"
                  strokeWidth={2} dot={false} name="OA 余额" />
              </LineChart>
            </ResponsiveContainer>
            <p className="text-[10px] text-slate-600 mt-1">
              OA 余额 = 首付后余额 + 每月新增 OA 贡献（{fmt(result.monthlyOAContrib)}/月）− 月供 OA 部分（{fmt(result.monthlyFromOA)}/月）· 2.5% 利率复利
            </p>
          </div>

          {/* Total cash upfront summary */}
          <div className="rounded-xl border border-blue-800 bg-blue-900/10 px-4 py-3">
            <p className="text-xs font-semibold text-blue-200 mb-2">购房所需资金总结</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-slate-900/60 px-3 py-2">
                <p className="text-slate-500 mb-0.5">签约前需准备的现金</p>
                <p className="text-white font-bold text-base">{fmt(result.totalCashUpfront)}</p>
                <p className="text-slate-600 text-[10px]">含印花税 {fmt(result.totalStampDuty)} + 现金首付 {fmt(result.minCashDP + result.cashForDP)}</p>
              </div>
              <div className="rounded-lg bg-slate-900/60 px-3 py-2">
                <p className="text-slate-500 mb-0.5">OA 用于首付</p>
                <p className={`font-bold text-base ${result.oaUsedForDP > 0 ? "text-green-400" : "text-slate-500"}`}>
                  {result.oaUsedForDP > 0 ? fmt(result.oaUsedForDP) : "OA 余额不足"}
                </p>
                <p className="text-slate-600 text-[10px]">
                  {result.oaUsedForDP > 0
                    ? `OA 剩余 ${fmt(result.oaAfterDP)} 供月供使用`
                    : `OA 余额 ${fmt(currentOA)}，需要 ${fmt(result.remainingDP)}`}
                </p>
              </div>
              <div className="rounded-lg bg-slate-900/60 px-3 py-2">
                <p className="text-slate-500 mb-0.5">每月现金负担</p>
                <p className={`font-bold text-base ${result.mortgageTakeHomePct > 0.5 ? "text-red-400" : "text-white"}`}>
                  {fmt(result.monthlyFromCash)}/月
                </p>
                <p className="text-slate-600 text-[10px]">到手工资的 {(result.mortgageTakeHomePct * 100).toFixed(0)}%</p>
              </div>
            </div>
          </div>
          {/* ── Buy-timing analysis ── */}
          {timing && (
            <div className="rounded-2xl border border-slate-700 bg-slate-800/40 p-4 flex flex-col gap-4">
              <div>
                <p className="text-sm font-semibold text-white">买房时机分析</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  根据当前 OA 存款速度（{fmt(timing.scenarios[0].monthlyFromOA)}/月），需要多久 OA 才足够支付首付 20%
                </p>
              </div>

              {/* OA progress toward down payment */}
              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                  <span>OA 进度 — 目标首付 {fmt(timing.oaRequiredForDP)}</span>
                  <span className={timing.oaProgressPct >= 100 ? "text-green-400 font-semibold" : ""}>
                    {timing.oaProgressPct}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${timing.oaProgressPct >= 100 ? "bg-green-500" : "bg-blue-500"}`}
                    style={{ width: `${Math.min(100, timing.oaProgressPct)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-600 mt-1">
                  <span>当前 OA {fmt(currentOA)}</span>
                  <span>需要 {fmt(timing.oaRequiredForDP)}</span>
                </div>
              </div>

              {/* Recommendation */}
              <div className={`rounded-xl px-4 py-3 text-sm ${
                timing.yearsToOASufficient === 0
                  ? "bg-green-900/30 border border-green-700 text-green-200"
                  : timing.yearsToOASufficient === null
                    ? "bg-red-900/20 border border-red-800 text-red-300"
                    : "bg-amber-900/20 border border-amber-800 text-amber-200"
              }`}>
                {timing.yearsToOASufficient === 0 && (
                  <span>OA 余额已经足够支付 20% 首付，无需额外现金补缺。</span>
                )}
                {timing.yearsToOASufficient !== null && timing.yearsToOASufficient > 0 && (
                  <span>
                    <span className="font-bold">建议再等约 {timing.yearsToOASufficient} 年</span>后买房 —— 届时 OA 将足够支付全部 20% 首付（{fmt(timing.oaRequiredForDP)}），可节省签约时 {fmt(timing.oaRequiredForDP - currentOA)} 的现金压力。
                  </span>
                )}
                {timing.yearsToOASufficient === null && (
                  <span>
                    以当前月薪 OA 贡献（{fmt(timing.scenarios[0].monthlyFromOA)}/月），OA <span className="font-bold">无法在 30 年内</span>累积到足够支付 20% 首付（{fmt(timing.oaRequiredForDP)}）。建议提高月薪或考虑现金补足。
                  </span>
                )}
              </div>

              {/* Scenario table */}
              <div>
                <p className="text-xs text-slate-400 mb-2">如果你在 N 年后买房（首付现金压力对比）</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-700">
                        <th className="pb-1.5 pr-3 font-normal">买房时间</th>
                        <th className="pb-1.5 pr-3 font-normal text-right">OA 余额</th>
                        <th className="pb-1.5 pr-3 font-normal text-right">OA 付首付</th>
                        <th className="pb-1.5 pr-3 font-normal text-right">现金补缺</th>
                        <th className="pb-1.5 font-normal text-right">签约总现金</th>
                      </tr>
                    </thead>
                    <tbody>
                      {timing.scenarios.map((s) => {
                        const isReady = s.oaForDP >= timing.oaRequiredForDP;
                        const isNow = s.yearsFromNow === 0;
                        return (
                          <tr key={s.yearsFromNow}
                            className={`border-b border-slate-800 ${isReady ? "text-green-300" : isNow ? "text-slate-200" : "text-slate-400"}`}>
                            <td className="py-1.5 pr-3 font-medium">
                              {s.yearsFromNow === 0 ? "现在" : `+${s.yearsFromNow} 年`}
                              {isReady && <span className="ml-1 text-green-400">✓</span>}
                            </td>
                            <td className="py-1.5 pr-3 text-right">{fmt(s.oaAtThat)}</td>
                            <td className="py-1.5 pr-3 text-right">{fmt(s.oaForDP)}</td>
                            <td className={`py-1.5 pr-3 text-right ${s.cashForDP > 0 ? "text-amber-400" : "text-green-400"}`}>
                              {s.cashForDP > 0 ? fmt(s.cashForDP) : "—"}
                            </td>
                            <td className="py-1.5 text-right font-semibold">{fmt(s.totalCashUpfront)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-[10px] text-slate-600 mt-1.5">
                  签约总现金 = 5% 强制现金首付 + 20% 现金补缺 + BSD/ABSD 印花税。每月月供金额不变（贷款 75%）。
                </p>
              </div>
            </div>
          )}

        </>
      )}

      {!result && (
        <div className="text-center text-slate-600 text-sm py-8">填入房产价格开始计算</div>
      )}
    </div>
  );
}
