'use client';

import React from 'react';
import { TrendingUp, BarChart2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

interface VolumeTrendsProps {
  trends: { date: string; calls: number; duration: number }[];
}

export function VolumeTrends({ trends }: VolumeTrendsProps) {
  const maxCalls = Math.max(...trends.map((t) => t.calls), 1);
  const totalCalls = trends.reduce((acc, curr) => acc + (curr.calls || 0), 0);
  const totalMinutes = (trends.reduce((acc, curr) => acc + (curr.duration || 0), 0) / 60).toFixed(1);

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="items-center">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <TrendingUp className="w-4 h-4 text-[#EA580C]" />
          <span>Call Activity Trend</span>
        </CardTitle>
        <Badge variant="neutral" size="sm">
          {trends.length > 0 ? `${trends.length} Days` : 'Real-time'}
        </Badge>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between">
        {trends.length === 0 ? (
          <EmptyState
            compact
            icon={<BarChart2 className="w-5 h-5" />}
            title="No calling volume in selected range"
            description="As calls are dispatched and connected, daily call counts and connected minutes will render here."
            className="border-dashed bg-[#F4F4F5]/50 flex-1"
          />
        ) : (
          <div className="flex flex-col justify-end flex-1">
            {/* Explicit height container so percentage bar heights render accurately */}
            <div className="h-44 flex items-end gap-2 sm:gap-3 pt-6 pb-2 border-b border-[#E4E4E7]">
              {trends.slice(-14).map((t) => {
                const heightPct = Math.max(Math.round((t.calls / maxCalls) * 100), 6);
                const label = t.date.length >= 10 ? t.date.slice(5) : t.date;
                return (
                  <div
                    key={t.date}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group min-w-0"
                  >
                    <div className="text-[10px] text-[#18181B] bg-[#F4F4F5] border border-[#E4E4E7] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap font-mono font-semibold">
                      {t.calls}
                    </div>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full max-w-[32px] bg-[#EA580C] group-hover:bg-[#C2410C] rounded-t-lg transition-colors duration-150 min-h-[6px]"
                        title={`${t.date}: ${t.calls} calls, ${(t.duration / 60).toFixed(1)} mins`}
                      />
                    </div>
                    <span className="text-[10px] text-[#71717A] group-hover:text-[#18181B] transition-colors font-mono truncate max-w-full">
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>

      {trends.length > 0 && (
        <CardFooter className="text-xs text-[#71717A]">
          <span>
            Total Calls:{' '}
            <strong className="text-[#18181B] font-mono">
              {totalCalls.toLocaleString('en-IN')}
            </strong>
          </span>
          <span>
            Connected:{' '}
            <strong className="text-[#18181B] font-mono">{totalMinutes} mins</strong>
          </span>
        </CardFooter>
      )}
    </Card>
  );
}

export default VolumeTrends;
