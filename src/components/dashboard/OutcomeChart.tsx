'use client';

import React from 'react';
import { PieChart, PhoneOff } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

interface OutcomeChartProps {
  outcomes: { status: string; count: number }[];
  totalCalls: number;
}

export function OutcomeChart({ outcomes, totalCalls }: OutcomeChartProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
      case 'SUCCESS':
        return 'bg-[#16A34A]';
      case 'NO_ANSWER':
      case 'UNANSWERED':
        return 'bg-[#D97706]';
      case 'BUSY':
      case 'IN_PROGRESS':
      case 'CONNECTED':
        return 'bg-[#2563EB]';
      case 'FAILED':
      case 'ERROR':
        return 'bg-[#DC2626]';
      case 'REJECTED':
        return 'bg-[#EA580C]';
      case 'CANCELLED':
        return 'bg-[#71717A]';
      default:
        return 'bg-[#A1A1AA]';
    }
  };

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="items-center">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <PieChart className="w-4 h-4 text-[#EA580C]" />
          <span>Call Outcome Breakdown</span>
        </CardTitle>
        <Badge variant="neutral" size="sm">
          {totalCalls.toLocaleString('en-IN')} Total
        </Badge>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-center">
        {totalCalls === 0 || outcomes.length === 0 ? (
          <EmptyState
            compact
            icon={<PhoneOff className="w-5 h-5" />}
            title="No calls recorded yet"
            description="Call outcome statistics (completed, no-answer, busy, failed) will populate here from live provider events."
            className="border-dashed bg-[#F4F4F5]/50"
          />
        ) : (
          <div className="space-y-4">
            {/* Stacked Outcome Bar */}
            <div className="w-full h-3 bg-[#F4F4F5] rounded-full overflow-hidden flex gap-0.5 p-0.5 border border-[#E4E4E7]">
              {outcomes.map((item) => {
                const pct = Math.max((item.count / totalCalls) * 100, 2);
                return (
                  <div
                    key={item.status}
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full ${getStatusColor(item.status)} transition-all duration-200`}
                    title={`${item.status.replace(/_/g, ' ')}: ${item.count} (${((item.count / totalCalls) * 100).toFixed(1)}%)`}
                  />
                );
              })}
            </div>

            {/* Outcome Breakdown Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {outcomes.map((item) => {
                const pct = ((item.count / totalCalls) * 100).toFixed(1);
                return (
                  <div
                    key={item.status}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[#F4F4F5]/70 border border-[#E4E4E7]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${getStatusColor(item.status)}`}
                      />
                      <span className="text-[#18181B] font-medium truncate">
                        {item.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <span className="text-[#18181B] font-semibold font-mono shrink-0 ml-2">
                      {item.count.toLocaleString('en-IN')}{' '}
                      <span className="text-[10px] text-[#71717A] font-sans font-normal">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default OutcomeChart;
