'use client';

import React from 'react';
import { TrendingUp, BarChart2 } from 'lucide-react';

interface VolumeTrendsProps {
  trends: { date: string; calls: number; duration: number }[];
}

export function VolumeTrends({ trends }: VolumeTrendsProps) {
  if (trends.length === 0) {
    return (
      <div className="bg-white border border-[#EBE6DC] rounded-2xl p-5 flex flex-col h-full shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#00B853]" />
            Daily Call Volume &amp; Connected Minutes
          </h3>
          <span className="text-xs text-stone-400">Real-time</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-[#EBE6DC] rounded-xl bg-[#FAF7F2]/50">
          <div className="w-10 h-10 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-400 mb-3">
            <BarChart2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-stone-700">No calling volume in selected range</p>
          <p className="text-xs text-stone-400 max-w-xs mt-1">
            As calls are dispatched and connected, daily call counts and verified connected minutes will render here.
          </p>
        </div>
      </div>
    );
  }

  const maxCalls = Math.max(...trends.map((t) => t.calls), 1);

  return (
    <div className="bg-white border border-[#EBE6DC] rounded-2xl p-5 flex flex-col h-full shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#00B853]" />
          Daily Call Volume &amp; Connected Minutes
        </h3>
        <span className="text-xs text-stone-500 font-medium">{trends.length} Days Recorded</span>
      </div>

      <div className="flex-1 flex items-end gap-3 pt-4 pb-2 border-b border-stone-200">
        {trends.map((t) => {
          const heightPct = Math.max((t.calls / maxCalls) * 100, 8);
          return (
            <div key={t.date} className="flex-1 flex flex-col items-center gap-2 group">
              <div className="text-[10px] text-stone-600 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap font-medium">
                {t.calls} calls
              </div>
              <div
                style={{ height: `${heightPct}%` }}
                className="w-full bg-gradient-to-t from-orange-400 to-[#FF6A00] rounded-t-lg transition-all duration-200 group-hover:brightness-105 min-h-[12px]"
                title={`${t.date}: ${t.calls} calls, ${(t.duration / 60).toFixed(1)} mins`}
              />
              <span className="text-[10px] text-stone-500 group-hover:text-stone-900 transition-colors font-medium">
                {t.date.substring(5)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="pt-3 flex items-center justify-between text-xs text-stone-500">
        <span>Daily Call Distribution</span>
        <span className="font-semibold text-stone-800">
          Total Duration: {(trends.reduce((acc, curr) => acc + curr.duration, 0) / 60).toFixed(1)} mins
        </span>
      </div>
    </div>
  );
}
