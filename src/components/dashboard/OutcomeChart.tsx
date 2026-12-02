'use client';

import React from 'react';
import { PhoneOff } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';

interface OutcomeChartProps {
  outcomes: { status: string; count: number }[];
  totalCalls: number;
}

const SUCCESS_STATUSES = new Set(['COMPLETED', 'SUCCESS']);

// Saffron is the single highlight (connected calls); every other outcome is a warm neutral.
const NEUTRAL_RAMP = ['#6E6556', '#A3998A', '#C4B8A2', '#DCD2BF', '#EDE6D8'];

function formatStatus(status: string): string {
  const s = status.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function OutcomeChart({ outcomes, totalCalls }: OutcomeChartProps) {
  const sorted = [...outcomes].sort((a, b) => {
    const aS = SUCCESS_STATUSES.has(a.status) ? 1 : 0;
    const bS = SUCCESS_STATUSES.has(b.status) ? 1 : 0;
    if (aS !== bS) return bS - aS;
    return b.count - a.count;
  });

  let neutralIdx = 0;
  const colored = sorted.map((item) => {
    const color = SUCCESS_STATUSES.has(item.status)
      ? '#FF6A00'
      : NEUTRAL_RAMP[Math.min(neutralIdx++, NEUTRAL_RAMP.length - 1)];
    return { ...item, color };
  });

  const connected = sorted
    .filter((o) => SUCCESS_STATUSES.has(o.status))
    .reduce((acc, o) => acc + o.count, 0);
  const connectedPct = totalCalls > 0 ? (connected / totalCalls) * 100 : 0;

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="border-b-0 pb-0">
        <div className="min-w-0">
          <CardTitle>Call outcomes</CardTitle>
          <CardDescription>How calls ended in this period</CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col">
        {totalCalls === 0 || outcomes.length === 0 ? (
          <EmptyState
            compact
            icon={<PhoneOff className="w-5 h-5" aria-hidden="true" />}
            title="No outcomes yet"
            description="Completed, unanswered, busy and failed calls are broken down here as they happen."
            className="flex-1 bg-transparent border-0"
          />
        ) : (
          <div className="space-y-5">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-[32px] leading-none text-[#17150F] tabular-nums">
                {connectedPct.toFixed(1)}%
              </span>
              <span className="text-xs text-[#6E6556]">
                connected, {connected.toLocaleString('en-IN')} of{' '}
                {totalCalls.toLocaleString('en-IN')} calls
              </span>
            </div>

            <div
              className="w-full h-2.5 rounded-full overflow-hidden flex gap-[2px] bg-[#F5F1E8]"
              role="img"
              aria-label={colored
                .map(
                  (o) =>
                    `${formatStatus(o.status)} ${((o.count / totalCalls) * 100).toFixed(1)}%`
                )
                .join(', ')}
            >
              {colored.map((item) => (
                <div
                  key={item.status}
                  style={{
                    width: `${Math.max((item.count / totalCalls) * 100, 1.5)}%`,
                    backgroundColor: item.color,
                  }}
                  className="h-full first:rounded-l-full last:rounded-r-full"
                  title={`${formatStatus(item.status)}: ${item.count}`}
                />
              ))}
            </div>

            <ul className="divide-y divide-[#EDE6D8] text-sm">
              {colored.map((item) => {
                const pct = ((item.count / totalCalls) * 100).toFixed(1);
                return (
                  <li key={item.status} className="flex items-center justify-between gap-3 py-2">
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="text-[#17150F] truncate">{formatStatus(item.status)}</span>
                    </span>
                    <span className="flex items-baseline gap-2 shrink-0 tabular-nums">
                      <span className="font-medium text-[#17150F]">
                        {item.count.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-[#A3998A] w-12 text-right">{pct}%</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default OutcomeChart;
