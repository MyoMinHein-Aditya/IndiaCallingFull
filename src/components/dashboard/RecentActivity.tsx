'use client';

import React from 'react';
import { Activity, Clock } from 'lucide-react';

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
      <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-5 flex flex-col h-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-purple-400" />
            Audit & System Activity
          </h3>
          <span className="text-xs text-zinc-500">Live Trail</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-zinc-800/60 rounded-lg">
          <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600 mb-3">
            <Clock className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-zinc-300">No activity logged yet</p>
          <p className="text-xs text-zinc-500 max-w-xs mt-1">
            System actions, security events, call dispatches, and agent updates will be recorded here in immutable audit logs.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Activity className="w-4 h-4 text-purple-400" />
          Audit & System Activity
        </h3>
        <span className="text-xs text-zinc-400 font-medium">Last {activities.length} Events</span>
      </div>

      <div className="divide-y divide-zinc-800/60 overflow-y-auto max-h-[300px]">
        {activities.map((act) => (
          <div key={act.id} className="py-2.5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-brand" />
              <div>
                <span className="font-semibold text-zinc-200">
                  {act.action.replace(/_/g, ' ')}
                </span>
                <span className="text-zinc-500 ml-2">
                  by {act.user_name || act.user_email || 'System'}
                </span>
              </div>
            </div>
            <span className="text-zinc-500 text-[11px]">
              {new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
