'use client';

import React from 'react';
import { TrendingUp, BarChart2 } from 'lucide-react';

interface VolumeTrendsProps {
  trends: { date: string; calls: number; duration: number }[];
}

export function VolumeTrends({ trends }: VolumeTrendsProps) {
  if (trends.length === 0) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col h-full shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#00B853]" />
            Daily Call Volume &amp; Connected Minutes
          </h3>
          <span className="text-xs text-neutral-400">Real-time</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-[#E5E7EB] rounded-xl bg-[#F4F5F7]/50">
          <div className="w-10 h-10 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-400 mb-3">
            <BarChart2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-neutral-700">No calling volume in selected range</p>
          <p className="text-xs text-neutral-400 max-w-xs mt-1">
            As calls are dispatched and connected, daily call counts and verified connected minutes will render here.
          </p>
        </div>
      </div>
    );
  }

  const maxCalls = Math.max(...trends.map((t) => t.calls), 1);

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col h-full shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#00B853]" />
          Daily Call Volume &amp; Connected Minutes
        </h3>
        <span className="text-xs text-neutral-500 font-medium">{trends.length} Days Recorded</span>
      </div>

      <div className="flex-1 flex items-end gap-3 pt-4 pb-2 border-b border-neutral-200">
        {trends.map((t) => {
          const heightPct = Math.max((t.calls / maxCalls) * 100, 8);
          return (
            <div key={t.date} className="flex-1 flex flex-col items-center gap-2 group">
              <div className="text-[10px] text-neutral-600 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap font-medium">
                {t.calls} calls
              </div>
              <div
                style={{ height: `${heightPct}%` }}
                className="w-full bg-gradient-to-t from-orange-400 to-[#FF6A00] rounded-t-lg transition-all duration-200 group-hover:brightness-105 min-h-[12px]"
                title={`${t.date}: ${t.calls} calls, ${(t.duration / 60).toFixed(1)} mins`}
              />
              <span className="text-[10px] text-neutral-500 group-hover:text-neutral-900 transition-colors font-medium">
                {t.date.substring(5)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="pt-3 flex items-center justify-between text-xs text-neutral-500">
        <span>Daily Call Distribution</span>
        <span className="font-semibold text-neutral-800">
          Total Duration: {(trends.reduce((acc, curr) => acc + curr.duration, 0) / 60).toFixed(1)} mins
        </span>
      </div>
    </div>
  );
}
