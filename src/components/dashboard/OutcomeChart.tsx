'use client';

import React from 'react';
import { PieChart, PhoneOff } from 'lucide-react';

interface OutcomeChartProps {
  outcomes: { status: string; count: number }[];
  totalCalls: number;
}

export function OutcomeChart({ outcomes, totalCalls }: OutcomeChartProps) {
  if (totalCalls === 0 || outcomes.length === 0) {
    return (
      <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-5 flex flex-col h-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <PieChart className="w-4 h-4 text-brand" />
            Call Outcome Distribution
          </h3>
          <span className="text-xs text-zinc-500">0 Total Calls</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-zinc-800/60 rounded-lg">
          <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600 mb-3">
            <PhoneOff className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-zinc-300">No calls recorded yet</p>
          <p className="text-xs text-zinc-500 max-w-xs mt-1">
            Call outcome statistics (completed, no-answer, busy, failed) will populate here from live provider events.
          </p>
        </div>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-emerald-500';
      case 'NO_ANSWER':
        return 'bg-amber-500';
      case 'BUSY':
        return 'bg-indigo-500';
      case 'FAILED':
        return 'bg-rose-500';
      case 'REJECTED':
        return 'bg-purple-500';
      case 'CANCELLED':
        return 'bg-zinc-500';
      default:
        return 'bg-zinc-600';
    }
  };

  return (
    <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <PieChart className="w-4 h-4 text-brand" />
          Call Outcome Distribution
        </h3>
        <span className="text-xs text-zinc-400 font-medium">{totalCalls} Total Calls</span>
      </div>

      {/* Outcome Bar Breakdown */}
      <div className="w-full h-3 bg-zinc-800 rounded-full overflow-hidden flex mb-4">
        {outcomes.map((item) => {
          const pct = Math.max((item.count / totalCalls) * 100, 2);
          return (
            <div
              key={item.status}
              style={{ width: `${pct}%` }}
              className={`h-full ${getStatusColor(item.status)}`}
              title={`${item.status}: ${item.count} (${((item.count / totalCalls) * 100).toFixed(1)}%)`}
            />
          );
        })}
      </div>

      {/* Legend & Details */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        {outcomes.map((item) => {
          const pct = ((item.count / totalCalls) * 100).toFixed(1);
          return (
            <div key={item.status} className="flex items-center justify-between p-2 rounded bg-zinc-900/60 border border-zinc-800/40">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${getStatusColor(item.status)}`} />
                <span className="text-zinc-300 font-medium">{item.status.replace('_', ' ')}</span>
              </div>
              <span className="text-zinc-400 font-semibold">{item.count} <span className="text-[10px] text-zinc-500">({pct}%)</span></span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
