'use client';

import React from 'react';
import { Activity, Clock } from 'lucide-react';
import { formatEventTime } from '@/lib/utils/dateTime';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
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

export function RecentActivity({ activities }: RecentActivityProps) {
  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="items-center">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Activity className="w-4 h-4 text-[#EA580C]" />
          <span>Recent Activity &amp; Audit Trail</span>
        </CardTitle>
        <Badge variant="neutral" size="sm">
          {activities.length > 0 ? `Last ${activities.length}` : 'Live Trail'}
        </Badge>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col">
        {activities.length === 0 ? (
          <EmptyState
            compact
            icon={<Clock className="w-5 h-5" />}
            title="No activity logged yet"
            description="System actions, security events, call dispatches, and agent updates will appear here."
            className="border-dashed bg-[#F4F4F5]/50 flex-1"
          />
        ) : (
          <div className="divide-y divide-[#E4E4E7] overflow-y-auto max-h-[320px] pr-1">
            {activities.map((act) => (
              <div
                key={act.id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[#EA580C] shrink-0" />
                  <div className="min-w-0">
                    <span className="font-semibold text-[#18181B]">
                      {act.action.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[#71717A] ml-1.5">
                      on {act.resource_type}
                    </span>
                    {act.user_name && (
                      <span className="text-[#71717A] ml-1.5 hidden sm:inline">
                        · {act.user_name}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right text-[#71717A] font-mono text-[11px] shrink-0">
                  <span>{formatEventTime(act.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default RecentActivity;
