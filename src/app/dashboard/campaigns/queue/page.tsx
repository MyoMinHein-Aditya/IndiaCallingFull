'use client';

import React, { useState, useEffect } from 'react';
import {
  Layers,
  RotateCw,
  PhoneCall,
  AlertCircle,
  Users,
  ShieldCheck,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  PageHeader,
  TableSkeleton,
} from '@/components/ui';
import { formatEventDate } from '@/lib/utils/dateTime';

export default function CallQueuePage() {
  const [activeCalls, setActiveCalls] = useState<any[]>([]);
  const [queuedLeads, setQueuedLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQueueData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [callsRes, leadsRes] = await Promise.all([
        fetch('/api/calls?status=INITIATED&limit=20'),
        fetch('/api/leads?status=NEW&limit=25'),
      ]);

      if (callsRes.ok) {
        const d = await callsRes.json();
        setActiveCalls(d.calls || []);
      }
      if (leadsRes.ok) {
        const d = await leadsRes.json();
        setQueuedLeads(d.leads || []);
      }
    } catch (err: any) {
      setError(err.message || 'Error loading queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueueData();
  }, []);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Live Telephony Calling Queue"
        subtitle="Real-time monitoring of active call executions, telephony channels, and queued contacts."
        breadcrumbs={[
          { label: 'Campaigns', href: '/dashboard/campaigns' },
          { label: 'Live Call Queue' },
        ]}
        badge={
          <Badge variant="orange" icon={<Layers className="w-3 h-3" />}>
            Sequential Engine
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchQueueData}
            disabled={loading}
            leftIcon={
              <RotateCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#EA580C]' : ''}`}
              />
            }
          >
            Refresh Queue
          </Button>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-3">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      {/* Live Channels Status - Graphite & White Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card padding="md" className="bg-[#18181B] border-[#27272A] text-white">
          <div className="text-xs text-[#A1A1AA] font-medium">
            Active Calling Channels
          </div>
          <div className="text-2xl font-bold text-[#16A34A] mt-1 font-mono">
            {activeCalls.length}
          </div>
          <div className="text-[11px] text-[#A1A1AA] mt-1">
            Simultaneous outbound connections
          </div>
        </Card>

        <Card padding="md">
          <div className="text-xs text-[#71717A] font-medium">Next In Line</div>
          <div className="text-2xl font-bold text-[#D97706] mt-1 font-mono">
            {queuedLeads.length}
          </div>
          <div className="text-[11px] text-[#71717A] mt-1">
            Leads awaiting call dispatch
          </div>
        </Card>

        <Card padding="md">
          <div className="text-xs text-[#71717A] font-medium flex items-center justify-between">
            <span>Telephony Policy</span>
            <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
          </div>
          <div className="text-lg font-bold text-[#18181B] mt-1 font-mono">
            09:00 - 21:00 IST
          </div>
          <div className="text-[11px] text-[#71717A] mt-1">
            TRAI statutory compliance
          </div>
        </Card>
      </div>

      {/* Active Executions & Queued Leads */}
      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-[#18181B] flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-[#16A34A]" />
              <span>Active In-Flight Calls</span>
            </h2>

            {activeCalls.length === 0 ? (
              <EmptyState
                compact
                icon={<PhoneCall className="w-5 h-5" />}
                title="No active calls at this moment"
                description="Start a campaign or dispatch a single call to monitor live channels here."
              />
            ) : (
              <div className="space-y-2.5">
                {activeCalls.map((call) => (
                  <Card
                    key={call.id}
                    padding="sm"
                    className="border-[#BBF7D0] bg-[#F0FDF4]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-ping shrink-0" />
                      <div>
                        <span className="font-semibold text-[#18181B] font-mono">
                          {call.maskedPhone || call.recipientPhone}
                        </span>
                        <span className="text-[#71717A] ml-2">
                          Agent: {call.agent_name || call.agentName || 'AI Voice'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[#71717A] text-[11px]">
                      <span>
                        Exec:{' '}
                        {(call.bolna_execution_id || call.bolnaExecutionId || '—').substring(
                          0,
                          16
                        )}
                      </span>
                      <Badge variant="success" dot>
                        {call.status}
                      </Badge>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-[#18181B] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#EA580C]" />
              <span>Queued Leads Waiting for Dispatch</span>
            </h2>

            <DataTable
              rowKey={(lead) => lead.id}
              data={queuedLeads}
              emptyTitle="Queue empty"
              emptyDescription="Upload contacts in Campaigns or Leads to populate this queue."
              columns={[
                {
                  key: 'full_name',
                  header: 'Lead Name',
                  render: (lead) => (
                    <span className="font-semibold text-[#18181B] text-xs">
                      {lead.full_name}
                    </span>
                  ),
                },
                {
                  key: 'phone',
                  header: 'Phone',
                  render: (lead) => (
                    <span className="font-mono text-xs text-[#71717A]">
                      {lead.maskedPhone || lead.phone_e164}
                    </span>
                  ),
                },
                {
                  key: 'campaign',
                  header: 'Campaign',
                  render: (lead) => (
                    <span className="text-xs text-[#71717A]">
                      {lead.campaign_name || 'Direct Import'}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (lead) => <Badge variant="warning">{lead.status}</Badge>,
                },
                {
                  key: 'created_at',
                  header: 'Created',
                  render: (lead) => (
                    <span className="text-xs text-[#71717A]">
                      {formatEventDate(lead.created_at)}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        </div>
      )}
    </div>
  );
}
