"use client";

import { Milestone } from "@/lib/milestones";
import { fmt } from "@/lib/retirement";

interface Props {
  milestones: Milestone[];
  currentAssets: number;
  recommendedReturn: number;
  label: string;
  color: string;
}

export default function MilestoneTracker({ milestones, currentAssets, label, color }: Props) {
  const achieved = milestones.filter((m) => m.yearsFromNow === 0);
  const upcoming = milestones.filter((m) => m.yearsFromNow !== 0 && m.hitAge !== null);
  const unreachable = milestones.filter((m) => m.hitAge === null);

  const next = upcoming[0];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">净资产里程碑</h2>
          <p className="text-xs text-slate-500 mt-0.5">基于{label}路径预测</p>
        </div>
        <div className="rounded-xl bg-slate-800 px-3 py-2 text-right">
          <p className="text-xs text-slate-500">当前资产</p>
          <p className="text-base font-bold text-white">{fmt(currentAssets)}</p>
        </div>
      </div>

      {/* Next milestone progress */}
      {next && (
        <div className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-slate-400">下一个里程碑</p>
            <p className="text-xs font-semibold" style={{ color }}>
              {next.yearsFromNow?.toFixed(1)} 年后 · 年龄 {next.hitAge}
            </p>
          </div>
          <p className="text-sm font-semibold text-white mb-1">{next.label}</p>
          <div className="h-2 rounded-full bg-slate-700 overflow-hidden mb-2">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min((currentAssets / next.amount) * 100, 100)}%`,
                backgroundColor: color,
              }}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-500">
            <span>{fmt(currentAssets)}</span>
            <span>{fmt(next.amount)}</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">{next.meaning}</p>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-4 text-[10px] text-slate-500 px-1">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-current" style={{ color }} />已达成</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full border-2 border-current" style={{ borderColor: color, backgroundColor: "transparent" }} />待达成</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-700" />40年内无法达到</span>
      </div>

      {unreachable.length > 0 && (
        <div className="rounded-xl bg-slate-800 px-3 py-2.5 text-xs text-slate-500">
          「40年内未达」不代表永远不能达到——通常意味着当前收益率或储蓄额度不够。可尝试：提高储蓄率、切换到回报更高的路径、或延长投资时间。
        </div>
      )}

      {/* Timeline */}
      <div className="flex flex-col gap-0">
        {milestones.map((m, i) => {
          const done = m.yearsFromNow === 0;
          const reachable = m.hitAge !== null;
          return (
            <div key={m.amount} className="flex gap-3 pb-3">
              {/* Connector */}
              <div className="flex flex-col items-center">
                <div
                  className={`w-3 h-3 rounded-full flex-shrink-0 mt-0.5 ${
                    done
                      ? "ring-2 ring-offset-2 ring-offset-slate-900"
                      : reachable
                      ? "border-2"
                      : "bg-slate-700"
                  }`}
                  style={
                    done
                      ? { backgroundColor: color }
                      : reachable
                      ? { borderColor: color, backgroundColor: "transparent" }
                      : {}
                  }
                />
                {i < milestones.length - 1 && (
                  <div
                    className="w-px flex-1 mt-1"
                    style={{ backgroundColor: done ? color : "#334155", minHeight: 16 }}
                  />
                )}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 pb-1">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-sm font-medium ${
                      done ? "text-white" : reachable ? "text-slate-300" : "text-slate-600"
                    }`}
                  >
                    {m.label}
                  </p>
                  {done ? (
                    <span className="text-[10px] font-semibold text-green-400 bg-green-900/30 px-1.5 py-0.5 rounded">
                      已达成
                    </span>
                  ) : reachable ? (
                    <span className="text-[10px] text-slate-400 whitespace-nowrap">
                      {m.yearsFromNow?.toFixed(1)}yr · {m.hitAge}岁
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-700">40年内未达</span>
                  )}
                </div>
                {(done || reachable) && (
                  <p className="text-xs text-slate-500 mt-0.5 leading-snug">{m.meaning}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
