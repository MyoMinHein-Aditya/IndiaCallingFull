'use client';

import React from 'react';
import { Clock } from 'lucide-react';
import { formatEventTime } from '@/lib/utils/dateTime';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';

interface RecentActivityProps {
  activities: {
    id: string;
    action: string;
    resource_type: string;
    resource_id?: string;
    created_at: string;
    user_name?: string;
    user_email?: string;
  }[];
}

function humanize(value: string): string {
  const s = (value || '').replace(/_/g, ' ').toLowerCase().trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

export function RecentActivity({ activities }: RecentActivityProps) {
  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="border-b-0 pb-0">
        <div className="min-w-0">
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>Audit trail of actions in this workspace</CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col">
        {activities.length === 0 ? (
          <EmptyState
            compact
            icon={<Clock className="w-5 h-5" aria-hidden="true" />}
            title="No activity yet"
            description="Sign-ins, call dispatches and agent changes are recorded here."
            className="flex-1 bg-transparent border-0"
          />
        ) : (
          <ol className="divide-y divide-[#EDE6D8] overflow-y-auto max-h-[340px] -mr-2 pr-2">
            {activities.map((act) => (
              <li key={act.id} className="py-2.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className="mt-[7px] w-1.5 h-1.5 rounded-full bg-[#D6CCB9] shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm text-[#17150F] truncate">
                      {humanize(act.action)}
                      {act.resource_type && (
                        <span className="text-[#6E6556]"> on {humanize(act.resource_type).toLowerCase()}</span>
                      )}
                    </p>
                    {act.user_name && (
                      <p className="text-xs text-[#6E6556] truncate">{act.user_name}</p>
                    )}
                  </div>
                </div>
                <time
                  dateTime={act.created_at}
                  className="text-xs text-[#A3998A] tabular-nums shrink-0 pt-0.5"
                >
                  {formatEventTime(act.created_at)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

export default RecentActivity;
