"use client";

import { useState, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer,
} from "recharts";
import {
  calculatePropertyPurchase,
  computeBuyTiming,
  maxAffordablePriceNow,
  HDB_LOAN_RATE,
  type BuyTimingInputs,
  type PropertyType,
} from "@/lib/propertyCalc";
import { computePurchaseImpact, type RetirementPlan } from "@/lib/purchaseImpact";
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
  propertyType: PropertyType;
  loanType: "bank" | "hdb";
  isFamily: boolean;
  largeFlat: boolean;
  coBuyerSalary: number;
  priceGrowth: number;
  cashSavings: number;
  monthlyCashSaving: number;
  maxMonthlyCash: number;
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

function Choice<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: [T, string][]; onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-slate-400">{label}</span>
      <div className="flex rounded-xl overflow-hidden border border-slate-700">
        {options.map(([v, text], i) => (
          <button key={v} type="button" onClick={() => onChange(v)}
            className={`flex-1 py-2 text-xs font-semibold transition ${i > 0 ? "border-l border-slate-700" : ""} ${
              value === v ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-400 hover:text-white"
            }`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

interface Props {
  age: number;
  monthlySalary: number;
  currentAssets: number;
  existingDebtMonthly: number;
  availableMonthly: number;
  monthlyRent: number;
  salaryGrowth: number;
  plan: RetirementPlan;
}

export default function PropertyCalcPanel({
  age, monthlySalary, currentAssets, existingDebtMonthly, availableMonthly,
  monthlyRent, salaryGrowth, plan,
}: Props) {
  const saved = useMemo(() => getSaved(), []);

  const [purchasePrice, setPurchasePrice] = useState(saved.purchasePrice ?? 1_500_000);
  const [currentOA, setCurrentOA] = useState(saved.currentOA ?? 0);
  const [loanTenure, setLoanTenure] = useState(saved.loanTenureYears ?? 25);
  const [interestRate, setInterestRate] = useState(saved.annualInterestRate ?? 0.035);
  const [citizenship, setCitizenship] = useState<"citizen" | "pr" | "foreigner">(saved.citizenshipStatus ?? "citizen");
  const [propCount, setPropCount] = useState<1 | 2 | 3>(saved.propertyCount ?? 1);
  const [propertyType, setPropertyType] = useState<PropertyType>(saved.propertyType ?? "private");
  const [loanType, setLoanType] = useState<"bank" | "hdb">(saved.loanType ?? "hdb");
  const [isFamily, setIsFamily] = useState(saved.isFamily ?? true);
  const [largeFlat, setLargeFlat] = useState(saved.largeFlat ?? false);
  const [coBuyerSalary, setCoBuyerSalary] = useState(saved.coBuyerSalary ?? 0);
  const [priceGrowth, setPriceGrowth] = useState(saved.priceGrowth ?? 0.03);
  const [cashSavings, setCashSavings] = useState(saved.cashSavings ?? currentAssets);
  const [monthlyCashSaving, setMonthlyCashSaving] = useState(saved.monthlyCashSaving ?? Math.round(availableMonthly / 2));
  const [maxMonthlyCash, setMaxMonthlyCash] = useState(saved.maxMonthlyCash ?? Math.round(availableMonthly / 2));

  function update<K extends keyof Saved>(key: K, val: Saved[K]) {
    persist({ [key]: val });
  }

  const inputs: BuyTimingInputs | null = useMemo(() => {
    if (!purchasePrice || purchasePrice <= 0) return null;
    return {
      propertyType, loanType, isFamily, largeFlat, coBuyerSalary, salaryGrowth, priceGrowth,
      purchasePrice,
      currentOA,
      age,
      monthlySalary,
      loanTenureYears: loanTenure,
      annualInterestRate: interestRate,
      citizenshipStatus: citizenship,
      propertyCount: propCount,
      existingDebtMonthly,
      cashSavings,
      monthlyCashSaving,
      maxMonthlyCash,
    };
  }, [purchasePrice, currentOA, age, monthlySalary, loanTenure, interestRate, citizenship, propCount,
    existingDebtMonthly, cashSavings, monthlyCashSaving, maxMonthlyCash,
    propertyType, loanType, isFamily, largeFlat, coBuyerSalary, salaryGrowth, priceGrowth]);

  const result = useMemo(() => inputs ? calculatePropertyPurchase(inputs) : null, [inputs]);
  const timing = useMemo(() => inputs ? computeBuyTiming(inputs) : null, [inputs]);
  const affordableNow = useMemo(() => inputs ? maxAffordablePriceNow(inputs) : 0, [inputs]);

  const buyYear = timing?.scenarios.find((s) => s.yearsFromNow === timing.yearsToBuy);
  const impact = useMemo(() => {
    if (!buyYear) return null;
    const start = buyYear.yearsFromNow * 12;
    return computePurchaseImpact(plan, [
      { fromMonth: start, toMonth: start + 1, monthly: buyYear.cashNeeded },
      { fromMonth: start, toMonth: start + buyYear.tenureYears * 12, monthly: buyYear.monthlyFromCash },
      { fromMonth: start, toMonth: Infinity, monthly: -monthlyRent },
    ]);
  }, [buyYear, plan, monthlyRent]);

  const isHDB = propertyType !== "private";

  const inputCls = "rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-full";

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-white">买房计算器</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          私宅与 HDB · 首付现金/OA 分摊 · 印花税 · 津贴 · TDSR/MSR
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Choice label="房产类型" value={propertyType}
          options={[["private", "私宅"], ["hdb_resale", "HDB 转售"], ["hdb_bto", "HDB BTO"]]}
          onChange={(v) => { setPropertyType(v); update("propertyType", v); }} />
        {isHDB && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Choice label="贷款" value={loanType}
              options={[["hdb", "HDB 贷款"], ["bank", "银行贷款"]]}
              onChange={(v) => { setLoanType(v); update("loanType", v); }} />
            <Choice label="申请方式" value={isFamily ? "family" : "single"}
              options={[["family", "家庭"], ["single", "单身"]]}
              onChange={(v) => { setIsFamily(v === "family"); update("isFamily", v === "family"); }} />
            {propertyType === "hdb_resale" && (
              <Choice label="户型（影响津贴）" value={largeFlat ? "large" : "small"}
                options={[["small", "4 房或以下"], ["large", "5 房或以上"]]}
                onChange={(v) => { setLargeFlat(v === "large"); update("largeFlat", v === "large"); }} />
            )}
          </div>
        )}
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
          <span className="text-[10px] text-slate-600">可从 myCPF 查看；共同买家的 OA 也加进来</span>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">共同买家月薪（税前，没有填 0）</label>
          <input type="number" min={0} value={coBuyerSalary} className={inputCls}
            onChange={(e) => { const v = Math.max(0, Number(e.target.value)); setCoBuyerSalary(v); update("coBuyerSalary", v); }} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">预计房价每年涨 %</label>
          <input type="number" step={0.5} value={Number((priceGrowth * 100).toFixed(2))} className={inputCls}
            onChange={(e) => { const v = Number(e.target.value) / 100; setPriceGrowth(v); update("priceGrowth", v); }} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">贷款年限</label>
          <input type="number" value={loanTenure} min={5} max={30} className={inputCls}
            onChange={(e) => { setLoanTenure(Number(e.target.value)); update("loanTenureYears", Number(e.target.value)); }} />
          <span className="text-[10px] text-slate-600">最长 {isHDB ? 25 : 30} 年，且 65 岁前还清</span>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-400">年利率（如 3.5 = 3.5%）</label>
          {isHDB && loanType === "hdb" ? (
            <p className="py-2 text-sm text-white">{(HDB_LOAN_RATE * 100).toFixed(1)}%（HDB 贷款固定按 CPF OA 利率 + 0.1%）</p>
          ) : (
            <input type="number" value={Number((interestRate * 100).toFixed(2))} step={0.1} className={inputCls}
              onChange={(e) => { const v = Number(e.target.value) / 100; setInterestRate(v); update("annualInterestRate", v); }} />
          )}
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
          {result.issues.length > 0 && (
            <div className="rounded-xl border border-red-800 bg-red-900/20 px-4 py-3 text-xs text-red-300">
              <p className="font-bold text-red-200">目前不符合资格</p>
              {result.issues.map((x) => <p key={x}>{x}</p>)}
            </div>
          )}
          {result.limitBreached && (
            <div className="rounded-xl border border-red-800 bg-red-900/20 px-4 py-3 text-xs text-red-300">
              <span className="font-bold text-red-200">贷不到 75%：</span>按 {(result.rules.stressRate * 100).toFixed(1)}% 的审批利率，
              {result.rules.isHDB && `房贷占收入 ${(result.msrPct * 100).toFixed(0)}%（MSR 上限 30%）`}
              {result.rules.isHDB && !result.rules.hdbLoan && "，"}
              {!result.rules.hdbLoan && `总债务占收入 ${(result.tdsrPct * 100).toFixed(0)}%（TDSR 上限 55%）`}
              。实际能贷多少请看下方「买房时机分析」。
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
                warn: result.limitBreached,
              },
              {
                label: result.rules.isHDB ? "MSR（房贷占税前收入）" : "TDSR（债务占税前收入）",
                value: `${((result.rules.isHDB ? result.msrPct : result.tdsrPct) * 100).toFixed(1)}%`,
                sub: `上限 ${result.rules.isHDB ? 30 : 55}%`,
                warn: result.limitBreached,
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
            <p className="text-xs font-semibold text-slate-400 mb-1">首付明细（{result.rules.hdbLoan ? "HDB" : "银行"}贷款 75%）</p>
            <Row label="房产价格" value={fmt(result.purchasePrice)} />
            <Row label="贷款（75%）" value={fmt(result.loanAmount)} indent />
            <Row label="首付合计（25%）" value={fmt(result.minCashDP + result.remainingDP)} indent />
            {result.minCashDP > 0 && (
              <Row label="最低现金首付（5%）" value={fmt(result.minCashDP)} indent sub="银行强制现金" />
            )}
            {result.grants > 0 && (
              <Row label="CPF 购房津贴（估算）" value={fmt(result.grants)} indent accent sub="首次购屋的公民；存入 OA，用来付首付" />
            )}
            <Row
              label="其余首付（OA / 津贴 / 现金）"
              value={fmt(result.remainingDP)}
              indent
              sub={result.oaUsedForDP > 0
                ? `OA 与津贴支付 ${fmt(result.oaUsedForDP)}${result.cashForDP > 0 ? `，不足部分现金补 ${fmt(result.cashForDP)}` : " ✓ 全覆盖"}`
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
                {result.oaAfterDP <= 0 && result.monthlyFromCash > 0
                  ? "OA 没有余额，每月新增的 OA 全数用于月供"
                  : "每月新增 OA 先付月供，剩下的留在 OA"}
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
                <p className="text-slate-500 mb-0.5">OA 与津贴用于首付</p>
                <p className={`font-bold text-base ${result.oaUsedForDP > 0 ? "text-green-400" : "text-slate-500"}`}>
                  {result.oaUsedForDP > 0 ? fmt(result.oaUsedForDP) : "OA 余额不足"}
                </p>
                <p className="text-slate-600 text-[10px]">
                  {result.oaUsedForDP > 0
                    ? `OA 剩余 ${fmt(result.oaAfterDP)} 供月供使用`
                    : `OA 余额 ${fmt(currentOA)}`}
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
                <p className="text-sm font-semibold text-white">买房时机分析：等几年才供得起？</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  贷款额按你供得起的月供和 {isHDB ? "MSR" : "TDSR"} 上限倒推，不足的部分用 OA{isHDB && "、津贴"}和现金补上
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {([
                  ["可用于买房的现金", cashSavings, setCashSavings, "cashSavings"],
                  ["等待期间每月存现金", monthlyCashSaving, setMonthlyCashSaving, "monthlyCashSaving"],
                  ["月供最多愿付现金", maxMonthlyCash, setMaxMonthlyCash, "maxMonthlyCash"],
                ] as const).map(([label, value, set, key]) => (
                  <label key={key} className="flex flex-col gap-1 text-xs text-slate-400">
                    {label}
                    <input type="number" min={0} value={value} className={inputCls}
                      onChange={(e) => { const v = Math.max(0, Number(e.target.value)); set(v); update(key, v); }} />
                  </label>
                ))}
              </div>

              <div className={`rounded-xl border px-4 py-3 text-sm ${
                timing.yearsToBuy === 0
                  ? "bg-green-900/30 border-green-700 text-green-200"
                  : timing.yearsToBuy === null
                    ? "bg-red-900/20 border-red-800 text-red-300"
                    : "bg-amber-900/20 border-amber-800 text-amber-200"
              }`}>
                <p className="font-bold">
                  {timing.yearsToBuy === 0 && "现在的首付和月供都负担得起"}
                  {timing.yearsToBuy === null && "以目前的条件，65 岁前都买不到这个价位"}
                  {!!timing.yearsToBuy && `约 ${timing.yearsToBuy} 年后（${age + timing.yearsToBuy} 岁）才负担得起`}
                </p>
                {timing.yearsToBuy !== 0 && (
                  <p className="text-xs mt-1">
                    {affordableNow > 0
                      ? `现在就能负担的房价上限约 ${fmt(affordableNow)}（同样身份与套数）。`
                      : timing.scenarios[0].issues.length > 0
                        ? timing.scenarios[0].issues.join("；")
                        : "目前的现金还不够支付任何价位的首付和印花税。"}
                  </p>
                )}
                {impact && (
                  <p className="text-xs mt-1">
                    对退休的影响：{impact.delayYears === null ? "推迟超过 40 年" : impact.delayYears === 0 ? "不会推迟" : `约推迟 ${impact.delayYears} 年`}
                    （{monthlyRent > 0 ? `已扣掉省下的住房支出 ${fmt(monthlyRent)}/月，` : ""}不把房子当作可花的资产）。
                  </p>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right whitespace-nowrap">
                  <thead>
                    <tr className="text-slate-500 border-b border-slate-700">
                      {["买房时间", "房价", "可贷款", "月供", "需要现金", "届时现金"].map((h, i) => (
                        <th key={h} className={`pb-1.5 pr-3 font-normal ${i === 0 ? "text-left" : i === 2 ? "hidden md:table-cell" : ""}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {timing.scenarios.map((s) => (
                      <tr key={s.yearsFromNow}
                        className={`border-b border-slate-800 ${s.feasible ? "text-green-300" : "text-slate-400"}`}>
                        <td className="py-1.5 pr-3 font-medium text-left">
                          {s.yearsFromNow === 0 ? "现在" : `+${s.yearsFromNow} 年`}{s.feasible && " ✓"}
                        </td>
                        <td className="py-1.5 pr-3">{fmt(s.price)}</td>
                        <td className="py-1.5 pr-3 hidden md:table-cell">{fmt(s.loanAmount)}</td>
                        <td className="py-1.5 pr-3">{fmt(s.monthlyMortgage)}</td>
                        <td className="py-1.5 pr-3">{fmt(s.cashNeeded)}</td>
                        <td className="py-1.5 pr-3">{fmt(s.cashAvailable)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] text-slate-600">
                假设薪水、每月存款和愿付月供每年增加 {Number((salaryGrowth * 100).toFixed(1))}%，房价每年涨 {Number((priceGrowth * 100).toFixed(1))}%，利率不变，现金储蓄不计利息。需要现金 = 印花税 + 强制现金首付 + 其他来源仍不够的部分。{isHDB && "津贴金额是估算，未计近父母津贴（PHG），请以 HDB 的 HFE 信为准。"}
              </p>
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
