'use client';

import React from 'react';
import { Target, Users } from 'lucide-react';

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
  if (totalLeads === 0) {
    return (
      <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-5 flex flex-col h-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Target className="w-4 h-4 text-blue-400" />
            Lead Qualification Funnel
          </h3>
          <span className="text-xs text-zinc-500">0 Leads</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-zinc-800/60 rounded-lg">
          <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600 mb-3">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-zinc-300">No leads uploaded</p>
          <p className="text-xs text-zinc-500 max-w-xs mt-1">
            Import leads via CSV, Excel, or CRM to view the autonomous qualification funnel and conversion rates.
          </p>
        </div>
      </div>
    );
  }

  const interestedPct = totalLeads > 0 ? ((interestedLeads / totalLeads) * 100).toFixed(1) : '0';
  const qualifiedPct = totalLeads > 0 ? ((qualifiedLeads / totalLeads) * 100).toFixed(1) : '0';
  const apptPct = totalLeads > 0 ? ((appointments / totalLeads) * 100).toFixed(1) : '0';

  const stages = [
    { label: 'Imported Leads', count: totalLeads, pct: '100%', color: 'bg-zinc-700 text-zinc-200' },
    { label: 'Interested Leads', count: interestedLeads, pct: `${interestedPct}%`, color: 'bg-blue-600 text-blue-100' },
    { label: 'Qualified Leads', count: qualifiedLeads, pct: `${qualifiedPct}%`, color: 'bg-emerald-600 text-emerald-100' },
    { label: 'Appointments Booked', count: appointments, pct: `${apptPct}%`, color: 'bg-amber-600 text-amber-100' },
  ];

  return (
    <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Target className="w-4 h-4 text-blue-400" />
          Lead Qualification Funnel
        </h3>
        <span className="text-xs text-zinc-400 font-medium">{totalLeads} Total Leads</span>
      </div>

      <div className="space-y-3 flex-1 flex flex-col justify-center">
        {stages.map((stg) => (
          <div key={stg.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">{stg.label}</span>
              <span className="font-semibold text-white">
                {stg.count} <span className="text-zinc-500 font-normal">({stg.pct})</span>
              </span>
            </div>
            <div className="w-full h-2.5 bg-zinc-800/80 rounded-full overflow-hidden">
              <div
                style={{ width: stg.pct === '0%' ? '2%' : stg.pct }}
                className={`h-full rounded-full ${stg.color.split(' ')[0]}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
