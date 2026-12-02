'use client';

import React from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';

interface ConversionFunnelProps {
  totalLeads: number;
  interestedLeads: number;
  qualifiedLeads: number;
  appointments: number;
}

export function ConversionFunnel({
  totalLeads,
  interestedLeads,
  qualifiedLeads,
  appointments,
}: ConversionFunnelProps) {
  const pctOf = (n: number) => (totalLeads > 0 ? (n / totalLeads) * 100 : 0);

  const stages = [
    { label: 'Leads', count: totalLeads, pct: 100, color: 'bg-[#C4B8A2]' },
    { label: 'Interested', count: interestedLeads, pct: pctOf(interestedLeads), color: 'bg-[#C4B8A2]' },
    { label: 'Qualified', count: qualifiedLeads, pct: pctOf(qualifiedLeads), color: 'bg-[#A3998A]' },
    { label: 'Appointments booked', count: appointments, pct: pctOf(appointments), color: 'bg-[#FF6A00]' },
  ];

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="border-b-0 pb-0">
        <div className="min-w-0">
          <CardTitle>Lead conversion</CardTitle>
          <CardDescription>From imported lead to booked appointment</CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-center">
        {totalLeads === 0 ? (
          <EmptyState
            compact
            icon={<Users className="w-5 h-5" aria-hidden="true" />}
            title="No leads yet"
            description="Import leads to see how many become interested, qualified and booked."
            action={
              <Link
                href="/dashboard/leads"
                className="inline-flex items-center h-8 px-3 text-xs font-medium rounded-[10px] bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1] hover:bg-[#F5F1E8] hover:border-[#D6CCB9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
              >
                Import leads
              </Link>
            }
            className="bg-transparent border-0"
          />
        ) : (
          <ol className="space-y-4">
            {stages.map((st) => (
              <li key={st.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-[#17150F]">{st.label}</span>
                  <span className="flex items-baseline gap-2 tabular-nums">
                    <span className="font-medium text-[#17150F]">
                      {st.count.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-[#A3998A] w-12 text-right">
                      {st.pct.toFixed(st.pct === 100 ? 0 : 1)}%
                    </span>
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#F5F1E8] rounded-full overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, st.pct)}%` }}
                    className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300 ${st.color}`}
                  />
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

export default ConversionFunnel;
