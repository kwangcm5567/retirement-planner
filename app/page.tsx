"use client";

import { useState, useMemo, useRef } from "react";
import RetirementForm, { FormSubmission } from "@/components/RetirementForm";
import GrowthChart from "@/components/GrowthChart";
import ResultSummary from "@/components/ResultSummary";
import PortfolioReview from "@/components/PortfolioReview";
import MonteCarloChart from "@/components/MonteCarloChart";
import StockRecommendations from "@/components/StockRecommendations";
import TaxStrategyPanel from "@/components/TaxStrategyPanel";
import MilestoneTracker from "@/components/MilestoneTracker";
import AchievableResult from "@/components/AchievableResult";
import FireAnalysisPanel from "@/components/FireAnalysisPanel";
import WhatIfPanel from "@/components/WhatIfPanel";
import IncomeStackPanel from "@/components/IncomeStackPanel";
import ActionPlanPanel from "@/components/ActionPlanPanel";

import {
  calculate, calculateAchievable,
  RetirementResult, AchievableResult as AchievableResultType,
  RetirementInputs, PATHS, fmt,
} from "@/lib/retirement";
import { runMonteCarlo, PATH_VOLATILITY } from "@/lib/monteCarlo";
import { buildTaxStrategy } from "@/lib/taxStrategy";
import { calculateMilestones } from "@/lib/milestones";
import { calculateCoastFire } from "@/lib/coastFire";
import { buildSWRSensitivity } from "@/lib/swr";
import { buildActionPlan } from "@/lib/actionPlan";
import { buildRebalanceReport } from "@/lib/rebalance";
import { toNominalValue, toRealValue } from "@/lib/inflation";
import { calculateCPFMonthly } from "@/lib/cpf";
import CPFPanel from "@/components/CPFPanel";
import CashFlowPanel from "@/components/CashFlowPanel";
import PropertyCalcPanel from "@/components/PropertyCalcPanel";
import VehicleCalcPanel from "@/components/VehicleCalcPanel";
import ProgressPanel from "@/components/ProgressPanel";
import { committedExpenses, computeCashFlow, type MonthlyExpenses } from "@/lib/cashFlow";
import type { PathKey } from "@/lib/retirement";

type Tab =
  | "overview"
  | "montecarlo"
  | "fire"
  | "whatif"
  | "income"
  | "cashflow"
  | "property"
  | "vehicle"
  | "cpf"
  | "progress"
  | "stocks"
  | "tax"
  | "milestones"
  | "action"
  | "portfolio";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "overview",    label: "总览",     icon: "📊" },
  { id: "montecarlo",  label: "概率",     icon: "🎲" },
  { id: "fire",        label: "FIRE",     icon: "🏖️" },
  { id: "whatif",      label: "假设",     icon: "🆚" },
  { id: "income",      label: "收入",     icon: "💰" },
  { id: "cashflow",    label: "现金流",   icon: "💵" },
  { id: "property",    label: "买房",     icon: "🏠" },
  { id: "vehicle",     label: "买车",     icon: "🏍️" },
  { id: "cpf",         label: "CPF",      icon: "🏛️" },
  { id: "progress",    label: "进度",     icon: "📅" },
  { id: "stocks",      label: "选股",     icon: "📈" },
  { id: "action",      label: "执行",     icon: "✅" },
  { id: "tax",         label: "税务",     icon: "🏦" },
  { id: "milestones",  label: "里程碑",   icon: "🎯" },
  { id: "portfolio",   label: "持仓",     icon: "🔬" },
];

interface AppState {
  mode: "maximize" | "target";
  inputs: RetirementInputs;
  targetResult: RetirementResult | null;
  achievableResult: AchievableResultType | null;
  expenses: MonthlyExpenses;
}

export default function Home() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [calcError, setCalcError] = useState<string | null>(null);
  const [showRealValues, setShowRealValues] = useState(false);
  const [savedScenarios, setSavedScenarios] = useState<{ name: string; state: AppState }[]>([]);
  const [scenarioName, setScenarioName] = useState("");
  const printRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  function saveScenario() {
    if (!state || !scenarioName.trim()) return;
    const name = scenarioName.trim();
    setSavedScenarios((prev) => [
      ...prev.filter((s) => s.name !== name),
      { name, state },
    ]);
    setScenarioName("");
  }

  function loadScenario(s: AppState) {
    setState(s);
    setActiveTab("overview");
  }

  function handleSubmit(submission: FormSubmission) {
    setCalcError(null);
    const { mode, expenses } = submission;
    const inputs = { ...submission.inputs, monthlyExpenses: committedExpenses(expenses) };
    try {
      if (mode === "maximize") {
        const achievableResult = calculateAchievable(
          inputs.currentAge, inputs.retirementAge,
          inputs.currentAssets, inputs.monthlySalary, inputs.portfolio,
          inputs.propertyValue, inputs.propertyLoan, inputs.salaryGrowth, inputs.monthlyExpenses
        );
        setState({ mode, inputs, targetResult: null, achievableResult, expenses });
      } else {
        setState({ mode, inputs, targetResult: calculate(inputs), achievableResult: null, expenses });
      }
      setActiveTab("overview");
    } catch (e) {
      setCalcError(e instanceof Error ? e.message : String(e));
    }
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  // ── Derived values ──────────────────────────────────────────────────────────

  const recommendedPath = useMemo(() => {
    if (!state) return null;
    if (state.mode === "maximize" && state.achievableResult)
      return state.achievableResult.sweet.path;
    if (state.mode === "target" && state.targetResult) {
      const key = state.targetResult.recommendedPathKey ?? state.targetResult.paths[1]?.key;
      return state.targetResult.paths.find((p) => p.key === key) ?? state.targetResult.paths[1];
    }
    return null;
  }, [state]);

  const monthlySavings = useMemo(() => {
    if (!state || !recommendedPath) return 0;
    if (state.mode === "maximize")
      return state.achievableResult!.sweet.monthlySavings;
    return (recommendedPath as { monthlySavingsNeeded?: number }).monthlySavingsNeeded ?? 0;
  }, [state, recommendedPath]);

  const targetNestEgg = useMemo(() => {
    if (!state) return 0;
    if (state.mode === "maximize") return state.achievableResult?.sweet.path.finalAssets ?? 0;
    return state.targetResult?.targetNestEgg ?? 0;
  }, [state]);

  const yearsToRetirement = useMemo(() => {
    if (!state) return 0;
    return Math.max(state.inputs.retirementAge - state.inputs.currentAge, 0);
  }, [state]);

  const salaryGrowth = state?.inputs.salaryGrowth ?? 0;
  // calculate()/calculateAchievable() start from this figure, so their targets
  // are only comparable with projections that start from it too
  const startingAssets = state
    ? state.inputs.currentAssets
      + Math.max(0, (state.inputs.propertyValue ?? 0) - (state.inputs.propertyLoan ?? 0))
    : 0;

  const mcResults = useMemo(() => {
    if (!state?.inputs || !recommendedPath) return null;
    const sweetRate = state.mode === "maximize" ? state.achievableResult!.sweet.savingsRate : null;
    const sweetScenario = sweetRate != null
      ? state.achievableResult!.scenarios.find((s) => s.savingsRate === sweetRate)
      : null;
    return PATHS.map((path) => {
      const contrib = state.mode === "maximize"
        ? state.achievableResult!.sweet.monthlySavings
        : state.targetResult!.paths.find((p) => p.key === path.key)?.monthlySavingsNeeded ?? 0;
      // In maximize mode each path targets its own expected final assets so that
      // success rate reflects the probability of beating that path's own projection
      // (not the sweet path's). This prevents aggressive paths from looking
      // artificially safe simply because they're measured against a conservative target.
      const pathTarget = sweetScenario != null
        ? (sweetScenario.paths.find((p) => p.key === path.key)?.finalAssets ?? targetNestEgg)
        : targetNestEgg;
      return {
        key: path.key, label: path.label, color: path.color,
        pathTarget,
        mc: runMonteCarlo({
          currentAssets: startingAssets,
          monthlyContribution: contrib,
          contributionGrowth: salaryGrowth,
          annualReturn: path.annualReturn,
          annualVolatility: PATH_VOLATILITY[path.key] ?? 0.15,
          years: yearsToRetirement,
          targetNestEgg: pathTarget,
          simCount: 1000,
        }),
      };
    });
  }, [state, recommendedPath, yearsToRetirement, targetNestEgg, startingAssets, salaryGrowth]);

  const taxStrategy = useMemo(() => {
    if (!state?.inputs || !recommendedPath) return null;
    return buildTaxStrategy(
      state.inputs.monthlySalary, monthlySavings,
      state.inputs.currentAge, state.inputs.isForeigner ?? false
    );
  }, [state, recommendedPath, monthlySavings]);

  const milestones = useMemo(() => {
    if (!state?.inputs || !recommendedPath) return null;
    return calculateMilestones(
      state.inputs.currentAssets, state.inputs.currentAge,
      monthlySavings, recommendedPath.annualReturn, 40, salaryGrowth
    );
  }, [state, recommendedPath, monthlySavings, salaryGrowth]);

  const coastFire = useMemo(() => {
    if (!state?.inputs || !recommendedPath) return null;
    return calculateCoastFire(
      startingAssets, targetNestEgg,
      recommendedPath.annualReturn, state.inputs.currentAge,
      state.inputs.retirementAge, monthlySavings, salaryGrowth
    );
  }, [state, recommendedPath, targetNestEgg, monthlySavings, startingAssets, salaryGrowth]);

  const swrScenarios = useMemo(() => {
    if (!state?.inputs) return null;
    const income = state.mode === "maximize"
      ? state.achievableResult?.sweet.path.monthlyPassiveIncome ?? 0
      : toNominalValue(state.inputs.monthlyPassiveIncome, yearsToRetirement);
    return buildSWRSensitivity(
      income, startingAssets, state.inputs.currentAge, state.inputs.retirementAge, salaryGrowth
    );
  }, [state, startingAssets, salaryGrowth, yearsToRetirement]);

  const whatIfBase = useMemo(() => {
    if (!state?.inputs || !recommendedPath) return null;
    // Savings rate must be relative to take-home (after CPF), consistent with whatIf.ts
    const takeHome = state.inputs.monthlySalary > 0
      ? calculateCPFMonthly(state.inputs.currentAge, state.inputs.monthlySalary).takeHome
      : 1;
    const savingsRate = state.mode === "maximize"
      ? state.achievableResult!.sweet.savingsRate
      : monthlySavings / Math.max(takeHome, 1);
    const targetMonthlyIncome = state.mode === "maximize"
      ? toRealValue(state.achievableResult!.sweet.path.monthlyPassiveIncome, yearsToRetirement)
      : state.inputs.monthlyPassiveIncome;
    return {
      label: "当前方案",
      currentAge: state.inputs.currentAge,
      retirementAge: state.inputs.retirementAge,
      currentAssets: startingAssets,
      salaryGrowth,
      monthlySalary: state.inputs.monthlySalary,
      savingsRate,
      annualReturn: recommendedPath.annualReturn,
      swr: 0.04,
      targetMonthlyIncome,
    };
  }, [state, recommendedPath, monthlySavings, startingAssets, salaryGrowth, yearsToRetirement]);

  const investmentIncome = useMemo(() => {
    if (!state || !recommendedPath) return 0;
    if (state.mode === "maximize") return state.achievableResult?.sweet.path.monthlyPassiveIncome ?? 0;
    return Math.round((targetNestEgg * 0.04) / 12);
  }, [state, recommendedPath, targetNestEgg]);

  const cashFlow = useMemo(() => {
    if (!state) return null;
    return computeCashFlow(state.inputs.currentAge, state.inputs.monthlySalary, state.expenses);
  }, [state]);

  const retirementPlan = useMemo(() => ({
    assets: startingAssets,
    monthlySavings,
    annualReturn: recommendedPath?.annualReturn ?? 0,
    salaryGrowth,
    yearsToRetirement,
  }), [startingAssets, monthlySavings, recommendedPath, salaryGrowth, yearsToRetirement]);

  const actionPlan = useMemo(() => {
    if (!state?.inputs || !recommendedPath) return null;
    const nextM = milestones?.find((m) => m.yearsFromNow && m.yearsFromNow > 0);
    return buildActionPlan(
      recommendedPath.key as PathKey,
      monthlySavings,
      state.inputs.monthlySalary,
      state.inputs.currentAssets,
      nextM?.amount ?? 0,
      nextM?.label ?? "",
      taxStrategy?.accounts.map((a) => ({ account: a.name, amount: a.monthlyContribution, note: a.note, priority: 1 })) ?? []
    );
  }, [state, recommendedPath, monthlySavings, milestones, taxStrategy]);

  const rebalanceReport = useMemo(() => {
    if (!state?.inputs || !recommendedPath) return null;
    const totalValue = state.inputs.currentAssets;
    if (totalValue === 0) return null;
    return buildRebalanceReport(recommendedPath.key as PathKey, state.inputs.portfolio, totalValue);
  }, [state, recommendedPath]);

  const portfolioAssessment = state?.mode === "target" ? state.targetResult?.portfolioAssessment : undefined;
  const recommendedPathKey = recommendedPath?.key as PathKey | undefined;

  // ── Monte Carlo success rate for header ────────────────────────────────────
  const mcSuccess = useMemo(() => {
    if (!mcResults || !recommendedPathKey) return null;
    const r = Math.round((mcResults.find((m) => m.key === recommendedPathKey)?.mc.successRate ?? 0) * 100);
    return { pct: r, color: r >= 80 ? "#34d399" : r >= 60 ? "#fbbf24" : "#f87171" };
  }, [mcResults, recommendedPathKey]);

  const currentMonth = new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "long" });

  // ── Print / PDF ─────────────────────────────────────────────────────────────
  function handlePrint() {
    window.print();
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white print:bg-white print:text-black">
      <div className="max-w-7xl mx-auto px-4 py-8" ref={printRef}>
        {/* Header */}
        <div className="mb-6 flex items-end justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-end gap-3 mb-1">
              <h1 className="text-2xl font-bold text-white print:text-black">退休计划器</h1>
              <span className="text-xs text-slate-500 mb-0.5">专业版 · 金融分析师级别</span>
            </div>
            <p className="text-slate-500 text-xs">
              反向求解 · Monte Carlo · Coast FIRE · SWR · What-If · 选股 · 税务 · 执行计划
            </p>
          </div>
          {state && (
            <div className="flex items-center gap-2 print:hidden flex-wrap">
              {/* Scenario save */}
              <div className="flex items-center gap-1">
                <input
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="方案名称…"
                  className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 w-32"
                />
                <button onClick={saveScenario} disabled={!scenarioName.trim()}
                  className="px-3 py-1.5 rounded-lg bg-slate-700 border border-slate-600 text-xs text-slate-300 hover:text-white hover:border-slate-500 transition disabled:opacity-40">
                  保存方案
                </button>
              </div>
              {savedScenarios.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap">
                  {savedScenarios.map((s) => (
                    <button key={s.name} onClick={() => loadScenario(s.state)}
                      className="px-2.5 py-1 rounded-lg bg-blue-900/30 border border-blue-800 text-xs text-blue-300 hover:text-white transition">
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-sm text-slate-300 hover:text-white hover:border-slate-500 transition ml-auto"
              >
                🖨️ 导出 PDF
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
          {/* Form */}
          <div className="lg:sticky lg:top-6 print:hidden">
            <RetirementForm onSubmit={handleSubmit} />
          </div>

          {/* Results */}
          <div ref={resultsRef} className="flex flex-col gap-4 scroll-mt-4">
            {state && recommendedPath ? (
              <>
                {/* Quick stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <QuickStat label="退休年龄" value={`${state.inputs.retirementAge} 岁`} sub={`${yearsToRetirement} 年后`} />
                  <QuickStat
                    label={state.mode === "maximize"
                      ? (showRealValues ? "月被动收入（今日购买力）" : "最优月被动收入")
                      : (showRealValues ? "所需总资产（今日购买力）" : "所需总资产")}
                    value={state.mode === "maximize"
                      ? fmt(showRealValues ? toRealValue(investmentIncome, yearsToRetirement) : investmentIncome)
                      : fmt(showRealValues ? toRealValue(targetNestEgg, yearsToRetirement) : targetNestEgg)}
                    accent
                  />
                  <QuickStat label="推荐路径" value={recommendedPath.label}
                    sub={`${(recommendedPath.annualReturn * 100).toFixed(0)}%/yr`}
                    color={recommendedPath.color} />
                  <QuickStat label="成功概率" value={mcSuccess ? `${mcSuccess.pct}%` : "—"}
                    sub="Monte Carlo 1000次" color={mcSuccess?.color} />
                </div>

                {/* Tab bar + inflation toggle */}
                <div className="flex flex-col gap-2 print:hidden">
                  <div className="flex gap-1 bg-slate-900 rounded-xl p-1 flex-wrap">
                    {TABS.map((tab) => (
                      <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition flex-1 justify-center whitespace-nowrap ${
                          activeTab === tab.id ? "bg-slate-700 text-white" : "text-slate-500 hover:text-slate-300"
                        }`}>
                        {tab.icon} {tab.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={() => setShowRealValues((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                        showRealValues
                          ? "bg-amber-900/30 border-amber-700 text-amber-300"
                          : "bg-slate-800 border-slate-700 text-slate-400 hover:text-white"
                      }`}
                    >
                      {showRealValues ? "显示实际购买力（通胀调整后）" : "显示名义金额（未调整通胀）"}
                    </button>
                  </div>
                  {showRealValues && (
                    <div className="rounded-xl bg-amber-900/20 border border-amber-800 px-3 py-2 text-xs text-amber-300">
                      已切换为<span className="font-semibold"> 今日购买力</span>模式：所有未来金额按 3% 年通胀率折算为今日等值，帮你判断退休后的真实生活水平。
                    </div>
                  )}
                </div>

                {/* Tab content */}
                <div className="print:flex print:flex-col print:gap-6">
                  {/* Overview */}
                  {(activeTab === "overview" || false) && activeTab === "overview" && (
                    <div className="flex flex-col gap-5">
                      {state.mode === "maximize" && state.achievableResult ? (
                        <AchievableResult
                          result={state.achievableResult}
                          monthlySalary={state.inputs.monthlySalary}
                          livingAssumed={!state.expenses.living}
                          currentAge={state.inputs.currentAge}
                          retirementAge={state.inputs.retirementAge}
                          currentAssets={state.inputs.currentAssets}
                        />
                      ) : state.targetResult ? (
                        <>
                          <GrowthChart paths={state.targetResult.paths}
                            targetNestEgg={state.targetResult.targetNestEgg}
                            retirementAge={state.inputs.retirementAge} />
                          <ResultSummary result={state.targetResult} inputs={state.inputs} />
                        </>
                      ) : null}
                    </div>
                  )}

                  {/* Monte Carlo */}
                  {activeTab === "montecarlo" && mcResults && (
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                      <h2 className="text-lg font-semibold text-white mb-1">Monte Carlo 概率分析</h2>
                      <p className="text-xs text-slate-500 mb-5">1000 次随机收益率模拟 · P10/P50/P90 区间</p>
                      <div className="flex flex-col gap-8">
                        {mcResults.map(({ key, label, color, mc, pathTarget }) => {
                          const pathDef = PATHS.find((p) => p.key === key);
                          return (
                            <div key={key}>
                              <div className="flex items-center gap-2 mb-3">
                                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                                <span className="text-sm font-semibold text-white">{label}</span>
                                {key === recommendedPathKey && (
                                  <span className="text-[10px] bg-blue-700 text-white px-1.5 py-0.5 rounded">推荐</span>
                                )}
                                <span className="text-xs text-slate-500">
                                  {((pathDef?.annualReturn ?? 0) * 100).toFixed(0)}% ± {((PATH_VOLATILITY[key] ?? 0.15) * 100).toFixed(0)}% σ
                                </span>
                              </div>
                              <MonteCarloChart mc={mc} currentAge={state.inputs.currentAge}
                                targetNestEgg={pathTarget} color={color} label={label} />
                              {key !== mcResults[mcResults.length - 1].key && (
                                <div className="border-t border-slate-800 mt-6" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* FIRE Analysis */}
                  {activeTab === "fire" && coastFire && swrScenarios && (
                    <FireAnalysisPanel
                      coast={coastFire}
                      swrScenarios={swrScenarios}
                      recommendedPathKey={recommendedPathKey}
                      color={recommendedPath.color}
                      nestEgg={targetNestEgg}
                      monthlyWithdrawal={investmentIncome}
                      annualReturn={recommendedPath.annualReturn}
                      annualVolatility={PATH_VOLATILITY[recommendedPath.key] ?? 0.15}
                      retirementAge={state.inputs.retirementAge}
                    />
                  )}

                  {/* What-If */}
                  {activeTab === "whatif" && whatIfBase && (
                    <WhatIfPanel base={whatIfBase} />
                  )}

                  {/* Cash Flow */}
                  {activeTab === "cashflow" && state.inputs.monthlySalary > 0 && (
                    <CashFlowPanel
                      age={state.inputs.currentAge}
                      retirementAge={state.inputs.retirementAge}
                      grossSalary={state.inputs.monthlySalary}
                      expenses={state.expenses}
                      recommendedMonthlySavings={monthlySavings}
                      salaryGrowth={salaryGrowth}
                    />
                  )}
                  {activeTab === "cashflow" && state.inputs.monthlySalary === 0 && (
                    <EmptyState message="请填入月薪以生成现金流分析" />
                  )}

                  {/* Property Calculator */}
                  {activeTab === "property" && cashFlow && (
                    <PropertyCalcPanel
                      age={state.inputs.currentAge}
                      monthlySalary={state.inputs.monthlySalary}
                      currentAssets={state.inputs.currentAssets}
                      existingDebtMonthly={state.expenses.installments}
                      availableMonthly={cashFlow.availableForSavings}
                      monthlyRent={state.expenses.rent}
                      salaryGrowth={salaryGrowth}
                      plan={retirementPlan}
                    />
                  )}

                  {/* Motorcycle vs car */}
                  {activeTab === "vehicle" && cashFlow && (
                    <VehicleCalcPanel
                      takeHome={cashFlow.takeHome}
                      monthlyExpenses={cashFlow.totalExpenses}
                      plan={retirementPlan}
                    />
                  )}

                  {/* Income Stack */}
                  {activeTab === "income" && (
                    <IncomeStackPanel
                      investmentIncome={investmentIncome}
                      targetMonthlyExpenses={
                        state.mode === "maximize"
                          ? investmentIncome
                          : state.inputs.monthlyPassiveIncome
                      }
                    />
                  )}

                  {/* Stocks */}
                  {activeTab === "stocks" && (
                    <StockRecommendations recommendedPathKey={recommendedPathKey} />
                  )}

                  {/* Action Plan */}
                  {activeTab === "action" && actionPlan && rebalanceReport ? (
                    <ActionPlanPanel
                      plan={actionPlan}
                      rebalance={rebalanceReport}
                      currentMonth={currentMonth}
                    />
                  ) : activeTab === "action" ? (
                    <EmptyState message="填写持仓百分比以生成完整执行计划" />
                  ) : null}

                  {/* Progress tracking */}
                  {activeTab === "progress" && recommendedPath && (
                    <ProgressPanel
                      yearlyProjection={
                        state.mode === "maximize" && state.achievableResult
                          ? state.achievableResult.sweet.path.yearlyProjection
                          : state.targetResult?.paths.find((p) => p.key === recommendedPathKey)?.yearlyProjection ?? []
                      }
                      currentAge={state.inputs.currentAge}
                      color={recommendedPath.color}
                      label={recommendedPath.label}
                    />
                  )}

                  {/* CPF */}
                  {activeTab === "cpf" && (
                    state.inputs.monthlySalary > 0 ? (
                      <CPFPanel
                        age={state.inputs.currentAge}
                        retirementAge={state.inputs.retirementAge}
                        monthlySalary={state.inputs.monthlySalary}
                        monthlySavingsTarget={monthlySavings}
                        salaryGrowth={salaryGrowth}
                      />
                    ) : (
                      <EmptyState message="请填入月薪以生成 CPF 分析" />
                    )
                  )}

                  {/* Tax */}
                  {activeTab === "tax" && (
                    state.inputs.monthlySalary > 0 && taxStrategy ? (
                      <TaxStrategyPanel strategy={taxStrategy} />
                    ) : (
                      <EmptyState message="请填入月薪以生成税务优化建议" />
                    )
                  )}

                  {/* Milestones */}
                  {activeTab === "milestones" && milestones && (
                    <MilestoneTracker
                      milestones={milestones}
                      currentAssets={state.inputs.currentAssets}
                      recommendedReturn={recommendedPath.annualReturn}
                      label={recommendedPath.label}
                      color={recommendedPath.color}
                    />
                  )}

                  {/* Portfolio */}
                  {activeTab === "portfolio" && (
                    portfolioAssessment ? (
                      <PortfolioReview assessment={portfolioAssessment} />
                    ) : (
                      <EmptyState message="填写持仓占比（选股系统 → 持仓诊断）以生成分析" />
                    )
                  )}
                </div>
              </>
            ) : calcError ? (
              <div className="flex flex-col items-center justify-center h-48 rounded-2xl border border-red-900 bg-red-900/10 text-center gap-2 px-6">
                <p className="text-red-400 text-sm font-semibold">计算出错</p>
                <p className="text-red-500 text-xs font-mono break-all">{calcError}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-80 rounded-2xl border border-dashed border-slate-800 text-center gap-3">
                <p className="text-4xl">📊</p>
                <p className="text-slate-400 text-sm font-medium">填写左侧表单，生成完整退休分析</p>
                <p className="text-slate-600 text-xs">默认模式：你有什么 → 系统告诉你能得到什么</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function QuickStat({ label, value, sub, accent, color }: {
  label: string; value: string; sub?: string; accent?: boolean; color?: string;
}) {
  return (
    <div className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-3">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className={`text-base font-bold ${!color && accent ? "text-purple-400" : !color ? "text-white" : ""}`}
        style={color ? { color } : undefined}>
        {value}
      </p>
      {sub && <p className="text-xs text-slate-600 mt-0.5">{sub}</p>}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center h-48 rounded-2xl border border-dashed border-slate-800 text-slate-600 text-sm">
      {message}
    </div>
  );
}
