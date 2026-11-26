'use client';

import React from 'react';
import { Activity, Clock } from 'lucide-react';
import { formatEventTime } from '@/lib/utils/dateTime';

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
  if (activities.length === 0) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col h-full shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-purple-600" />
            Audit &amp; System Activity
          </h3>
          <span className="text-xs text-neutral-400">Live Trail</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-[#E5E7EB] rounded-xl bg-[#F4F5F7]/50">
          <div className="w-10 h-10 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-400 mb-3">
            <Clock className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-neutral-700">No activity logged yet</p>
          <p className="text-xs text-neutral-400 max-w-xs mt-1">
            System actions, security events, call dispatches, and agent updates will be recorded here in immutable audit logs.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col h-full shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
          <Activity className="w-4 h-4 text-purple-600" />
          Audit &amp; System Activity
        </h3>
        <span className="text-xs text-neutral-500 font-medium">Last {activities.length} Events</span>
      </div>

      <div className="divide-y divide-[#E5E7EB] overflow-y-auto max-h-[300px]">
        {activities.map((act) => (
          <div key={act.id} className="py-2.5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#FF6A00]" />
              <div>
                <span className="font-semibold text-neutral-900">
                  {act.action.replace(/_/g, ' ')}
                </span>
                <span className="text-neutral-400 ml-1.5 font-normal">
                  on {act.resource_type}
                </span>
              </div>
            </div>
            <div className="text-right text-neutral-400 font-mono text-[11px]">
              <span>{formatEventTime(act.created_at)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
