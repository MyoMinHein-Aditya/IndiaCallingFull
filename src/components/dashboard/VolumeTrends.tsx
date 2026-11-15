'use client';

import React from 'react';
import { TrendingUp, BarChart2 } from 'lucide-react';

interface VolumeTrendsProps {
  trends: { date: string; calls: number; duration: number }[];
}

export function VolumeTrends({ trends }: VolumeTrendsProps) {
  if (trends.length === 0) {
    return (
      <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-5 flex flex-col h-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Daily Call Volume & Connected Minutes
          </h3>
          <span className="text-xs text-zinc-500">Real-time</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-zinc-800/60 rounded-lg">
          <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600 mb-3">
            <BarChart2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-zinc-300">No calling volume in selected range</p>
          <p className="text-xs text-zinc-500 max-w-xs mt-1">
            As calls are dispatched and connected, daily call counts and verified connected minutes will render here.
          </p>
        </div>
      </div>
    );
  }

  const maxCalls = Math.max(...trends.map((t) => t.calls), 1);

  return (
    <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          Daily Call Volume & Connected Minutes
        </h3>
        <span className="text-xs text-zinc-400 font-medium">{trends.length} Days Recorded</span>
      </div>

      <div className="flex-1 flex items-end gap-3 pt-4 pb-2 border-b border-zinc-800">
        {trends.map((t) => {
          const heightPct = Math.max((t.calls / maxCalls) * 100, 8);
          return (
            <div key={t.date} className="flex-1 flex flex-col items-center gap-2 group">
              <div className="text-[10px] text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                {t.calls} calls
              </div>
              <div
                style={{ height: `${heightPct}%` }}
                className="w-full bg-gradient-to-t from-brand/60 to-brand rounded-t transition-all group-hover:from-brand group-hover:to-amber-400 min-h-[12px]"
                title={`${t.date}: ${t.calls} calls, ${(t.duration / 60).toFixed(1)} mins`}
              />
              <span className="text-[10px] text-zinc-500 group-hover:text-zinc-300 transition-colors">
                {t.date.substring(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
