"use client";

import { useMemo, useState } from "react";
import {
  calculateVehicle, minDownPaymentPct,
  type VehicleInputs, type VehicleKind, type VehicleResult,
} from "@/lib/vehicleCalc";
import { computePurchaseImpact, type RetirementPlan } from "@/lib/purchaseImpact";
import { loanFromPayment } from "@/lib/propertyCalc";

const LS_KEY = "vehicleCalcData";

type Both = Record<VehicleKind, VehicleInputs>;

const DEFAULTS: Both = {
  motorcycle: {
    price: 18_000, omvAbove20k: false, downPaymentPct: 0.3, loanTenureYears: 5, flatRate: 0.05,
    insuranceYearly: 500, roadTaxYearly: 60, fuelMonthly: 60, parkingMonthly: 20,
    maintenanceYearly: 500, ownershipYears: 10, residualValue: 0,
  },
  car: {
    price: 200_000, omvAbove20k: true, downPaymentPct: 0.4, loanTenureYears: 7, flatRate: 0.028,
    insuranceYearly: 1_800, roadTaxYearly: 740, fuelMonthly: 250, parkingMonthly: 200,
    maintenanceYearly: 1_200, ownershipYears: 10, residualValue: 0,
  },
};

const KINDS: { id: VehicleKind; label: string }[] = [
  { id: "motorcycle", label: "🏍️ 摩多车" },
  { id: "car", label: "🚗 汽车" },
];

type NumberField = Exclude<keyof VehicleInputs, "omvAbove20k">;

const FIELDS: { key: NumberField; label: string; percent?: boolean }[] = [
  { key: "price", label: "上路总价（含 COE）" },
  { key: "downPaymentPct", label: "首付 %", percent: true },
  { key: "loanTenureYears", label: "贷款年限" },
  { key: "flatRate", label: "平息年利率 %", percent: true },
  { key: "insuranceYearly", label: "保险 / 年" },
  { key: "roadTaxYearly", label: "路税 / 年" },
  { key: "maintenanceYearly", label: "保养维修 / 年" },
  { key: "fuelMonthly", label: "油费 / 月" },
  { key: "parkingMonthly", label: "停车 + ERP / 月" },
  { key: "ownershipYears", label: "使用年数" },
  { key: "residualValue", label: "期末残值" },
];

function load(): Both {
  try {
    const saved = JSON.parse(localStorage.getItem(LS_KEY) ?? "{}");
    return {
      motorcycle: { ...DEFAULTS.motorcycle, ...saved.motorcycle },
      car: { ...DEFAULTS.car, ...saved.car },
    };
  } catch {
    return DEFAULTS;
  }
}

function money(n: number): string {
  return `${n < 0 ? "-" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-SG")}`;
}

interface Props {
  takeHome: number;
  monthlyExpenses: number;
  plan: RetirementPlan;
}

export default function VehicleCalcPanel({ takeHome, monthlyExpenses, plan }: Props) {
  const [data, setData] = useState<Both>(load);

  function update(kind: VehicleKind, patch: Partial<VehicleInputs>) {
    const next = { ...data, [kind]: { ...data[kind], ...patch } };
    setData(next);
    try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  }

  const results: Record<VehicleKind, VehicleResult> = useMemo(() => ({
    motorcycle: calculateVehicle("motorcycle", data.motorcycle),
    car: calculateVehicle("car", data.car),
  }), [data]);

  const impact = useMemo(() => {
    const of = (k: VehicleKind) => {
      const r = results[k];
      const endMonth = Math.max(1, data[k].ownershipYears) * 12;
      return computePurchaseImpact(plan, [
        { fromMonth: 0, toMonth: 1, monthly: r.downPayment },
        { fromMonth: 0, toMonth: r.loanTenureYears * 12, monthly: r.installment },
        { fromMonth: 0, toMonth: endMonth, monthly: r.runningMonthly },
        { fromMonth: endMonth, toMonth: endMonth + 1, monthly: -data[k].residualValue },
      ]);
    };
    return { motorcycle: of("motorcycle"), car: of("car") };
  }, [plan, results, data]);

  const left = (r: VehicleResult) => takeHome - monthlyExpenses - r.monthlyDuringLoan;

  const rows: { label: string; render: (r: VehicleResult, k: VehicleKind) => string; strong?: boolean; warn?: (r: VehicleResult) => boolean }[] = [
    { label: "首付现金", render: (r) => `${money(r.downPayment)}（${Math.round(r.downPaymentPct * 100)}%）`, strong: true },
    { label: "贷款额", render: (r) => money(r.loanAmount) },
    { label: "贷款年限", render: (r) => `${r.loanTenureYears} 年` },
    { label: "每月分期", render: (r) => money(r.installment) },
    { label: "每月养车", render: (r) => money(r.runningMonthly) },
    { label: "贷款期每月总支出", render: (r) => money(r.monthlyDuringLoan), strong: true },
    ...(takeHome > 0 ? [
      { label: "占到手工资", render: (r: VehicleResult) => `${((r.monthlyDuringLoan / takeHome) * 100).toFixed(0)}%` },
      { label: "买车后每月剩余", render: (r: VehicleResult) => money(left(r)), strong: true, warn: (r: VehicleResult) => left(r) < 0 },
    ] : []),
    { label: "贷款利息合计", render: (r) => money(r.totalInterest) },
    { label: "实际年利率（EIR）", render: (r) => `${(r.effectiveRate * 100).toFixed(1)}%` },
    { label: "使用期总花费", render: (r, k) => `${money(r.totalCost)} / ${Math.max(1, data[k].ownershipYears)} 年`, strong: true },
    { label: "平均每月成本", render: (r) => money(r.averageMonthlyCost) },
    { label: "退休推迟", strong: true, render: (_r, k) => {
      const d = impact[k].delayYears;
      return d === null ? "超过 40 年" : `${d} 年`;
    } },
    { label: "可借房贷减少", render: (r) => money(loanFromPayment(r.installment, 0.04, 25)) },
  ];

  const inputCls = "w-full min-w-0 rounded-lg bg-slate-800 border border-slate-700 px-2 py-1.5 text-right text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";
  const grid = "grid grid-cols-[1.1fr_1fr_1fr] gap-2 items-center";
  const diff = results.car.averageMonthlyCost - results.motorcycle.averageMonthlyCost;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-white">摩多车 vs 汽车</h2>
        <p className="text-xs text-slate-500 mt-0.5">CPF 不能用来买车，以下全部是现金支出</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs md:text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-white">
              <th className="py-2 text-left font-normal text-slate-500">对比</th>
              {KINDS.map((k) => <th key={k.id} className="py-2 pl-2 text-right">{k.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-slate-800">
                <td className="py-2 text-slate-400">{row.label}</td>
                {KINDS.map((k) => (
                  <td key={k.id} className={`py-2 pl-2 text-right ${
                    row.warn?.(results[k.id]) ? "text-red-400 font-bold" : row.strong ? "text-white font-bold" : "text-slate-300"
                  }`}>
                    {row.render(results[k.id], k.id)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-blue-800 bg-blue-900/10 px-4 py-3 text-sm text-blue-200">
        平均每月，{diff >= 0 ? "汽车比摩多车" : "摩多车比汽车"}多花 <span className="font-bold">{money(Math.abs(diff))}</span>。
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-white">改成你的数字</p>
        <div className={`${grid} text-xs text-slate-500 text-right`}>
          <span />
          {KINDS.map((k) => <span key={k.id}>{k.label}</span>)}
        </div>
        {FIELDS.map((f) => (
          <div key={f.key} className={grid}>
            <span className="text-xs text-slate-400">{f.label}</span>
            {KINDS.map((k) => {
              const raw = data[k.id][f.key];
              return (
                <input key={k.id} type="number" min={0} aria-label={`${k.label} ${f.label}`} className={inputCls}
                  placeholder="0"
                  value={(f.percent ? Number((raw * 100).toFixed(2)) : raw) || ""}
                  onChange={(e) => {
                    const v = Math.max(0, Number(e.target.value));
                    update(k.id, { [f.key]: f.percent ? v / 100 : v });
                  }} />
              );
            })}
          </div>
        ))}
        <div className={grid}>
          <span className="text-xs text-slate-400">汽车 OMV</span>
          <span />
          <select aria-label="汽车 OMV" className={inputCls} value={data.car.omvAbove20k ? "above" : "below"}
            onChange={(e) => update("car", { omvAbove20k: e.target.value === "above" })}>
            <option value="above">{"> $20k"}</option>
            <option value="below">≤ $20k</option>
          </select>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        「退休推迟」假设只买一次，车的开销全部从每月存款和资产里扣，投资回报按你的推荐路径计算。
        预设数字是估算，请换成车行和保险公司的报价。汽车首付至少 {minDownPaymentPct("car", data.car.omvAbove20k) * 100}%、贷款最长 7 年（MAS 规定），填低了会自动按规定计算；摩多车贷款条件由车行或银行决定。
        2026 年 12 月 9 日 COE 成交价：摩多车 $10,501，A 组 $128,790，B 组 $128,989。
        「可借房贷减少」按 TDSR、4% 利率和 25 年估算，只在 TDSR 成为你的贷款限制时才有影响。
      </p>
    </div>
  );
}
