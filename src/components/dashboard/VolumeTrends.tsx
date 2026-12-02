'use client';

import React from 'react';
import { BarChart2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';

interface VolumeTrendsProps {
  trends: { date: string; calls: number; duration: number }[];
}

function formatDayLabel(date: string): string {
  // Expecting YYYY-MM-DD; fall back to the raw string otherwise.
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) return date;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export function VolumeTrends({ trends }: VolumeTrendsProps) {
  const visible = trends.slice(-14);
  const maxCalls = Math.max(...visible.map((t) => t.calls || 0), 1);
  const totalCalls = trends.reduce((acc, curr) => acc + (curr.calls || 0), 0);
  const totalMinutes = Math.round(
    trends.reduce((acc, curr) => acc + (curr.duration || 0), 0) / 60
  );
  // Show at most ~7 axis labels so they never collide on small screens.
  const labelEvery = Math.max(1, Math.ceil(visible.length / 7));

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="border-b-0 pb-0">
        <div className="min-w-0">
          <CardTitle>Call volume</CardTitle>
          <CardDescription>
            {visible.length > 0
              ? `Daily calls over the last ${visible.length} active ${visible.length === 1 ? 'day' : 'days'}`
              : 'Daily calls placed by your agents'}
          </CardDescription>
        </div>
        {trends.length > 0 && (
          <dl className="flex items-start gap-5 text-right shrink-0">
            <div>
              <dt className="text-[11px] text-[#6E6556]">Calls</dt>
              <dd className="text-sm font-semibold text-[#17150F] tabular-nums">
                {totalCalls.toLocaleString('en-IN')}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#6E6556]">Talk time</dt>
              <dd className="text-sm font-semibold text-[#17150F] tabular-nums">
                {totalMinutes.toLocaleString('en-IN')} min
              </dd>
            </div>
          </dl>
        )}
      </CardHeader>

      <CardContent className="flex-1 flex flex-col">
        {visible.length === 0 ? (
          <EmptyState
            compact
            icon={<BarChart2 className="w-5 h-5" aria-hidden="true" />}
            title="No calls in this period"
            description="Daily call counts and talk time appear here once your agents start calling."
            className="flex-1 bg-transparent border-0"
          />
        ) : (
          <figure className="flex-1 flex flex-col justify-end">
            <figcaption className="sr-only">
              Bar chart of daily call counts.{' '}
              {visible
                .map((t) => `${formatDayLabel(t.date)}: ${t.calls} calls`)
                .join('; ')}
            </figcaption>
            <div className="relative h-48" aria-hidden="true">
              {/* Hairline guides */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                <div className="border-t border-dashed border-[#EDE6D8]" />
                <div className="border-t border-dashed border-[#EDE6D8]" />
                <div className="border-t border-[#E6DFD1]" />
              </div>
              <span className="absolute -top-2 left-0 text-[10px] text-[#A3998A] tabular-nums bg-[#FFFDF8] pr-1">
                {maxCalls}
              </span>

              <div className="relative h-full flex items-end gap-1.5 sm:gap-2.5 pl-6">
                {visible.map((t, idx) => {
                  const heightPct = Math.max(Math.round(((t.calls || 0) / maxCalls) * 100), 3);
                  const isLatest = idx === visible.length - 1;
                  return (
                    <div
                      key={t.date}
                      className="flex-1 h-full flex items-end justify-center group min-w-0"
                      title={`${formatDayLabel(t.date)}: ${t.calls} calls, ${Math.round(
                        (t.duration || 0) / 60
                      )} min`}
                    >
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`relative w-full max-w-[28px] rounded-t-[5px] transition-colors duration-150 ${
                          isLatest
                            ? 'bg-[#FF6A00]'
                            : 'bg-[#DCD2BF] group-hover:bg-[#C4B8A2]'
                        }`}
                      >
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-medium text-[#17150F] tabular-nums opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                          {t.calls}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex gap-1.5 sm:gap-2.5 pl-6 mt-2" aria-hidden="true">
              {visible.map((t, idx) => (
                <span
                  key={t.date}
                  className="flex-1 min-w-0 text-center text-[10px] text-[#A3998A] tabular-nums truncate"
                >
                  {idx % labelEvery === 0 || idx === visible.length - 1
                    ? formatDayLabel(t.date)
                    : ''}
                </span>
              ))}
            </div>
          </figure>
        )}
      </CardContent>
    </Card>
  );
}

export default VolumeTrends;
