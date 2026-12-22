"use client";

import { useState, useEffect } from "react";
import { useForm, type Resolver, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { RetirementInputs } from "@/lib/retirement";
import type { MonthlyExpenses } from "@/lib/cashFlow";

const LS_KEY = "retirementFormData";

// ── Schemas ──────────────────────────────────────────────────────────────────

const baseSchema = z.object({
  currentAge: z.coerce.number().int().min(18).max(80),
  retirementAge: z.coerce.number().int().min(20).max(90),
  currentAssets: z.coerce.number().min(0),
  monthlySalary: z.coerce.number().min(0).default(0),
  monthlyPassiveIncome: z.coerce.number().min(0).default(0),
  propertyValue: z.coerce.number().min(0).default(0),
  propertyLoan: z.coerce.number().min(0).default(0),
  portfolioStocks: z.coerce.number().min(0).max(100).default(0),
  portfolioOptions: z.coerce.number().min(0).max(100).default(0),
  portfolioFunds: z.coerce.number().min(0).max(100).default(0),
  portfolioCash: z.coerce.number().min(0).max(100).default(0),
  isForeigner: z.boolean().default(false),
  salaryGrowthPct: z.coerce.number().min(0).max(15).default(3),
  monthlyRent: z.coerce.number().min(0).default(0),
  monthlyInstallments: z.coerce.number().min(0).default(0),
  monthlyLiving: z.coerce.number().min(0).default(0),
}).refine((d) => d.retirementAge > d.currentAge, {
  message: "退休年龄必须大于当前年龄",
  path: ["retirementAge"],
});

type FormRaw = z.infer<typeof baseSchema>;

// ── Sub-components ────────────────────────────────────────────────────────────

function Field({
  label, hint, error, optional, children,
}: {
  label: string; hint?: string; error?: string; optional?: boolean; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium text-slate-300">{label}</label>
        {optional && (
          <span className="text-xs text-slate-600 bg-slate-800 px-1.5 py-0.5 rounded">选填</span>
        )}
      </div>
      {children}
      {hint && !error && <span className="text-xs text-slate-500">{hint}</span>}
      {error && <span className="text-xs text-red-400">{error}</span>}
    </div>
  );
}

const inputCls =
  "rounded-lg bg-slate-800 border border-slate-700 px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition w-full";

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-t border-slate-800 pt-4 mt-1">
      <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">
        {children}
      </h3>
    </div>
  );
}

// ── Main form ─────────────────────────────────────────────────────────────────

export interface FormSubmission {
  inputs: RetirementInputs;
  mode: "target" | "maximize"; // target = user set income; maximize = system calculates max
  expenses: MonthlyExpenses;
}

interface Props {
  onSubmit: (data: FormSubmission) => void;
}

export default function RetirementForm({ onSubmit }: Props) {
  // "maximize": system finds max income given salary
  // "target": user specifies desired income and system checks feasibility
  const [mode, setMode] = useState<"maximize" | "target">("maximize");
  const [isForeigner, setIsForeigner] = useState(false);

  // Load saved data from localStorage
  function getSavedDefaults(): Partial<FormRaw> {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(LS_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type AnyResolver = Resolver<any>;
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<FormRaw>({
    resolver: zodResolver(baseSchema) as AnyResolver,
    defaultValues: {
      currentAge: 28,
      retirementAge: 35,
      currentAssets: 50000,
      monthlySalary: 8000,
      monthlyPassiveIncome: 0,
      salaryGrowthPct: 3,
      portfolioStocks: 0,
      portfolioOptions: 0,
      portfolioFunds: 0,
      portfolioCash: 0,
      ...getSavedDefaults(),
    },
  });

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // Auto-save to localStorage on change
  useEffect(() => {
    const sub = watch((data) => {
      try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch { /* ignore */ }
    });
    return () => sub.unsubscribe();
  }, [watch]);

  const [s, o, f, c] = useWatch({
    control,
    name: ["portfolioStocks", "portfolioOptions", "portfolioFunds", "portfolioCash"],
  });
  const portfolioSum = (Number(s) || 0) + (Number(o) || 0) + (Number(f) || 0) + (Number(c) || 0);
  const portfolioOk = portfolioSum === 0 || Math.abs(portfolioSum - 100) < 0.5;

  function handleValid(raw: FormRaw) {
    onSubmit({
      mode,
      expenses: {
        rent: raw.monthlyRent ?? 0,
        installments: raw.monthlyInstallments ?? 0,
        living: raw.monthlyLiving ?? 0,
      },
      inputs: {
        currentAge: raw.currentAge,
        retirementAge: raw.retirementAge,
        currentAssets: raw.currentAssets,
        monthlyPassiveIncome: mode === "maximize" ? 0 : (raw.monthlyPassiveIncome ?? 0),
        monthlySalary: raw.monthlySalary ?? 0,
        propertyValue: raw.propertyValue || undefined,
        propertyLoan: raw.propertyLoan || undefined,
        isForeigner,
        salaryGrowth: raw.salaryGrowthPct / 100,
        portfolio: {
          stocks: raw.portfolioStocks ?? 0,
          options: raw.portfolioOptions ?? 0,
          funds: raw.portfolioFunds ?? 0,
          cash: raw.portfolioCash ?? 0,
        },
      },
    });
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void handleSubmit(handleValid)(e); }}
      className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">我的财务状况</h2>
        {mounted && (
          <span className="text-[10px] text-slate-600 bg-slate-800 border border-slate-700 px-2 py-1 rounded-lg flex items-center gap-1 shrink-0 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
            自动保存
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500 -mt-2">填入真实数字，系统会帮你找到最优退休路径。全部字段自动保存，刷新不丢失。</p>

      {/* ── Age & assets ── */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="当前年龄" error={errors.currentAge?.message}>
          <input type="number" {...register("currentAge")} className={inputCls} placeholder="28" />
        </Field>
        <Field
          label="目标退休年龄"
          hint="不确定？先填 45，看看差多少再调整"
          error={(errors as Record<string, { message?: string }>).retirementAge?.message}
        >
          <input type="number" {...register("retirementAge")} className={inputCls} placeholder="45" />
        </Field>
      </div>

      <Field
        label="当前总资产 (SGD)"
        hint="所有储蓄 + 投资账户合计（不含房产）。例：银行存款 $20k + 券商账户 $30k = 填 50000"
        error={errors.currentAssets?.message}
      >
        <input type="number" {...register("currentAssets")} className={inputCls} placeholder="50000" />
      </Field>

      <Field
        label="当前月薪（税前，SGD）"
        hint="填税前总包，系统据此计算你每月实际能存多少。例：月薪 $6,000 约可存 $1,800–$2,400（30–40%）"
        error={errors.monthlySalary?.message}
      >
        <input type="number" {...register("monthlySalary")} className={inputCls} placeholder="6000" />
      </Field>

      <Field
        label="预计每年加薪 %"
        hint="每月存款会跟着薪水一起增加。3% 等于只跟上通胀；想保守一点就填 0"
        error={errors.salaryGrowthPct?.message}
      >
        <input type="number" step="0.5" {...register("salaryGrowthPct")} className={inputCls} placeholder="3" />
      </Field>

      {/* ── Monthly expenses ── */}
      <SectionHeader>月度固定支出（选填）</SectionHeader>
      <p className="text-xs text-slate-500 -mt-2">
        填入每月固定支出，系统计算扣除 CPF 和支出后你真正可以存多少钱。<br />
        <span className="text-slate-600">例：房租 $1,800 + 分期 $500 + 日常 $1,200 → 实际可储蓄金额见「现金流」标签</span>
      </p>
      <div className="grid grid-cols-1 gap-3">
        <Field label="住房支出（房租 / 房贷月供，SGD）" optional error={errors.monthlyRent?.message}>
          <input type="number" {...register("monthlyRent")} className={inputCls} placeholder="1800" />
        </Field>
        <Field label="分期付款（车贷 / 个人贷款 / 信用卡分期，SGD）" optional error={errors.monthlyInstallments?.message}>
          <input type="number" {...register("monthlyInstallments")} className={inputCls} placeholder="0" />
        </Field>
        <Field label="日常生活（餐饮 / 交通 / 水电 / 订阅，SGD）" optional error={errors.monthlyLiving?.message}>
          <input type="number" {...register("monthlyLiving")} className={inputCls} placeholder="1200" />
        </Field>
      </div>

      {/* ── Property ── */}
      <SectionHeader>房产净值（选填）</SectionHeader>
      <p className="text-xs text-slate-500 -mt-2">
        填入后系统会把房产净值计入总净资产，帮你更准确估算财务状况。<br />
        <span className="text-slate-600">例：HDB 现值 $600k，剩余贷款 $200k → 净值 $400k</span>
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="房产现值 (SGD)" optional>
          <input type="number" {...register("propertyValue")} className={inputCls} placeholder="500000" />
        </Field>
        <Field label="剩余贷款 (SGD)" optional hint="无贷款填 0">
          <input type="number" {...register("propertyLoan")} className={inputCls} placeholder="0" />
        </Field>
      </div>

      {/* ── Mode toggle ── */}
      <SectionHeader>退休收入目标</SectionHeader>

      <div className="flex rounded-xl overflow-hidden border border-slate-700">
        <button
          type="button"
          onClick={() => setMode("maximize")}
          className={`flex-1 py-2.5 text-xs font-semibold transition ${
            mode === "maximize"
              ? "bg-blue-600 text-white"
              : "bg-slate-800 text-slate-400 hover:text-white"
          }`}
        >
          ✦ 帮我算最高可达金额
        </button>
        <button
          type="button"
          onClick={() => setMode("target")}
          className={`flex-1 py-2.5 text-xs font-semibold transition ${
            mode === "target"
              ? "bg-blue-600 text-white"
              : "bg-slate-800 text-slate-400 hover:text-white"
          }`}
        >
          我有目标金额
        </button>
      </div>

      {mode === "maximize" ? (
        <div className="rounded-xl bg-blue-900/20 border border-blue-800 px-4 py-3 text-xs text-blue-300 leading-relaxed">
          <p className="font-semibold text-blue-200 mb-1">适合刚开始规划、还没有具体目标的人</p>
          系统会穷举所有储蓄率（10%→60%）× 四条投资路径的组合，找出在你<span className="font-semibold text-blue-200">生活费不低于 $1,500/月</span>的前提下，退休时能得到的最高月被动收入，并给出具体操作步骤。
        </div>
      ) : (
        <>
          <Field
            label="期望月被动收入 (SGD)"
            hint="你退休后每月希望有多少「不需要工作」的收入？例：新加坡两口之家基本生活约需 $3,000–$4,000/月"
            error={errors.monthlyPassiveIncome?.message}
          >
            <input
              type="number"
              {...register("monthlyPassiveIncome")}
              className={inputCls}
              placeholder="4000"
            />
          </Field>
          <div className="rounded-xl bg-slate-800 px-3 py-2.5 text-xs text-slate-400">
            系统会分别测算保守/稳健/激进/极激进四条路径，显示每条路径<span className="text-white">每月需存多少</span>以及<span className="text-white">你的月薪够不够</span>。
          </div>
        </>
      )}

      {/* ── Portfolio ── */}
      <SectionHeader>当前持仓组合（选填）</SectionHeader>
      <p className="text-xs text-slate-500 -mt-2">
        填入各类资产占比（合计 100%），系统诊断是否与你的投资路径匹配。<br />
        <span className="text-slate-600">例：全放 ETF → 填「ETF/基金 100」；一半个股一半 ETF → 填「个股 50，ETF 50」</span>
      </p>

      <div className="grid grid-cols-2 gap-3">
        <Field label="个股 / 主动选股 %" optional>
          <input type="number" {...register("portfolioStocks")} className={inputCls} placeholder="0" />
        </Field>
        <Field label="期权 / 衍生品 %" optional>
          <input type="number" {...register("portfolioOptions")} className={inputCls} placeholder="0" />
        </Field>
        <Field label="ETF / 基金 / 指数 %" optional>
          <input type="number" {...register("portfolioFunds")} className={inputCls} placeholder="0" />
        </Field>
        <Field label="现金 / 债券 / 存款 %" optional>
          <input type="number" {...register("portfolioCash")} className={inputCls} placeholder="0" />
        </Field>
      </div>

      {mounted && portfolioSum > 0 && (
        <div
          className={`text-xs px-3 py-2 rounded-lg border ${
            portfolioOk
              ? "border-green-800 bg-green-900/20 text-green-400"
              : "border-yellow-800 bg-yellow-900/20 text-yellow-400"
          }`}
        >
          当前合计：{portfolioSum.toFixed(0)}%
          {!portfolioOk && " — 系统将自动归一化"}
        </div>
      )}

      {/* ── Residency status (affects SRS limit) ── */}
      <SectionHeader>身份状态（影响 SRS 上限）</SectionHeader>
      <div className="flex rounded-xl overflow-hidden border border-slate-700">
        <button
          type="button"
          onClick={() => setIsForeigner(false)}
          className={`flex-1 py-2.5 flex flex-col items-center gap-0.5 transition ${
            !isForeigner
              ? "bg-blue-600 text-white"
              : "bg-slate-800 text-slate-400 hover:text-white"
          }`}
        >
          <span className="text-xs font-semibold">公民 / PR</span>
          <span className="text-[10px] opacity-75">SRS $15,300/yr</span>
        </button>
        <button
          type="button"
          onClick={() => setIsForeigner(true)}
          className={`flex-1 py-2.5 flex flex-col items-center gap-0.5 transition ${
            isForeigner
              ? "bg-blue-600 text-white"
              : "bg-slate-800 text-slate-400 hover:text-white"
          }`}
        >
          <span className="text-xs font-semibold">外籍人士</span>
          <span className="text-[10px] opacity-75">SRS $35,700/yr</span>
        </button>
      </div>

      <button
        type="submit"
        className="mt-1 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold py-3 transition"
      >
        {mode === "maximize" ? "计算我能得到的最高收入 →" : "分析我的退休计划 →"}
      </button>
    </form>
  );
}
