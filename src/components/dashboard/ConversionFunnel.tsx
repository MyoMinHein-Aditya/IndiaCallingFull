'use client';

import React from 'react';
import { Target, Users } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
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
  const interestedPct = totalLeads > 0 ? ((interestedLeads / totalLeads) * 100).toFixed(1) : '0.0';
  const qualifiedPct = totalLeads > 0 ? ((qualifiedLeads / totalLeads) * 100).toFixed(1) : '0.0';
  const apptPct = totalLeads > 0 ? ((appointments / totalLeads) * 100).toFixed(1) : '0.0';

  const stages = [
    {
      label: 'Imported Leads',
      count: totalLeads,
      pct: '100%',
      width: '100%',
      color: 'bg-[#18181B]',
    },
    {
      label: 'Interested Leads',
      count: interestedLeads,
      pct: `${interestedPct}%`,
      width: `${Math.min(100, Number(interestedPct))}%`,
      color: 'bg-[#2563EB]',
    },
    {
      label: 'Qualified Leads',
      count: qualifiedLeads,
      pct: `${qualifiedPct}%`,
      width: `${Math.min(100, Number(qualifiedPct))}%`,
      color: 'bg-[#16A34A]',
    },
    {
      label: 'Appointments Booked',
      count: appointments,
      pct: `${apptPct}%`,
      width: `${Math.min(100, Number(apptPct))}%`,
      color: 'bg-[#EA580C]',
    },
  ];

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="items-center">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Target className="w-4 h-4 text-[#2563EB]" />
          <span>Lead Conversion Funnel</span>
        </CardTitle>
        <Badge variant="neutral" size="sm">
          {totalLeads.toLocaleString('en-IN')} Contacts
        </Badge>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-center">
        {totalLeads === 0 ? (
          <EmptyState
            compact
            icon={<Users className="w-5 h-5" />}
            title="No leads uploaded"
            description="Import leads via CSV, Excel, or CRM to view the autonomous qualification funnel and conversion rates."
            className="border-dashed bg-[#F4F4F5]/50"
          />
        ) : (
          <div className="space-y-4">
            {stages.map((st) => (
              <div key={st.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#18181B]">{st.label}</span>
                  <span className="text-[#18181B] font-semibold font-mono">
                    {st.count.toLocaleString('en-IN')}{' '}
                    <span className="text-[11px] text-[#71717A] font-sans font-normal">
                      ({st.pct})
                    </span>
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#F4F4F5] rounded-full overflow-hidden border border-[#E4E4E7]">
                  <div
                    style={{ width: st.width }}
                    className={`h-full rounded-full transition-all duration-300 ${st.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default ConversionFunnel;
