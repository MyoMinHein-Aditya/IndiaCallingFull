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
      <div className="bg-white border border-[#EBE6DC] rounded-2xl p-5 flex flex-col h-full shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
            <PieChart className="w-4 h-4 text-[#FF6A00]" />
            Call Outcome Distribution
          </h3>
          <span className="text-xs text-stone-400">0 Total Calls</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-[#EBE6DC] rounded-xl bg-[#FAF7F2]/50">
          <div className="w-10 h-10 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-400 mb-3">
            <PhoneOff className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-stone-700">No calls recorded yet</p>
          <p className="text-xs text-stone-400 max-w-xs mt-1">
            Call outcome statistics (completed, no-answer, busy, failed) will populate here from live provider events.
          </p>
        </div>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-[#00B853]';
      case 'NO_ANSWER':
        return 'bg-amber-500';
      case 'BUSY':
        return 'bg-blue-500';
      case 'FAILED':
        return 'bg-rose-500';
      case 'REJECTED':
        return 'bg-purple-500';
      case 'CANCELLED':
        return 'bg-stone-400';
      default:
        return 'bg-stone-400';
    }
  };

  return (
    <div className="bg-white border border-[#EBE6DC] rounded-2xl p-5 flex flex-col h-full shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
          <PieChart className="w-4 h-4 text-[#FF6A00]" />
          Call Outcome Distribution
        </h3>
        <span className="text-xs text-stone-500 font-medium">{totalCalls} Total Calls</span>
      </div>

      {/* Outcome Bar Breakdown */}
      <div className="w-full h-3 bg-stone-100 rounded-full overflow-hidden flex mb-4">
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
            <div key={item.status} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC]">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${getStatusColor(item.status)}`} />
                <span className="text-stone-700 font-medium">{item.status.replace('_', ' ')}</span>
              </div>
              <span className="text-stone-900 font-semibold">{item.count} <span className="text-[10px] text-stone-400 font-normal">({pct}%)</span></span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
