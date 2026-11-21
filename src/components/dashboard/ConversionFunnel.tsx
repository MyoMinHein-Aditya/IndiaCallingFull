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
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col h-full shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
            <Target className="w-4 h-4 text-blue-600" />
            Lead Qualification Funnel
          </h3>
          <span className="text-xs text-neutral-400">0 Leads</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-[#E5E7EB] rounded-xl bg-[#F4F5F7]/50">
          <div className="w-10 h-10 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-400 mb-3">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-neutral-700">No leads uploaded</p>
          <p className="text-xs text-neutral-400 max-w-xs mt-1">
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
    { label: 'Imported Leads', count: totalLeads, pct: '100%', color: 'bg-neutral-800 text-white' },
    { label: 'Interested Leads', count: interestedLeads, pct: `${interestedPct}%`, color: 'bg-blue-600 text-white' },
    { label: 'Qualified Leads', count: qualifiedLeads, pct: `${qualifiedPct}%`, color: 'bg-[#00B853] text-white' },
    { label: 'Appointments Booked', count: appointments, pct: `${apptPct}%`, color: 'bg-[#FF6A00] text-white' },
  ];

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col h-full shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
          <Target className="w-4 h-4 text-blue-600" />
          Lead Qualification Funnel
        </h3>
        <span className="text-xs text-neutral-500 font-medium">{totalLeads} Total Contacts</span>
      </div>

      <div className="space-y-3.5 flex-1 justify-center flex flex-col">
        {stages.map((st, i) => (
          <div key={st.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-700">{st.label}</span>
              <span className="text-neutral-900 font-bold">
                {st.count} <span className="text-[11px] text-neutral-400 font-normal">({st.pct})</span>
              </span>
            </div>
            <div className="h-3 w-full bg-neutral-100 rounded-full overflow-hidden p-0.5 border border-neutral-200">
              <div
                style={{ width: st.pct }}
                className={`h-full rounded-full transition-all duration-300 ${st.color}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
