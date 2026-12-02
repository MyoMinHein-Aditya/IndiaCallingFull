'use client';

import React, { useState, useEffect } from 'react';
import { RotateCw, PhoneCall, AlertCircle } from 'lucide-react';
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
import { getIstWindowState } from '@/components/calling/campaignCadence';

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

  const windowState = getIstWindowState();

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Live queue"
        subtitle="Calls on the line right now and contacts waiting to be called."
        breadcrumbs={[
          { label: 'Campaigns', href: '/dashboard/campaigns' },
          { label: 'Live queue' },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchQueueData}
            disabled={loading}
            leftIcon={<RotateCw className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />}
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <div role="alert" className="px-4 py-3 rounded-xl bg-[#FDF1F0] border border-[#F2C9C5] text-[#A61F1F] text-sm flex items-center gap-3">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>We couldn&apos;t load the queue. {error}</span>
        </div>
      )}

      <dl className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card padding="md">
          <dt className="text-xs text-[#6E6556] flex items-center gap-2">
            {activeCalls.length > 0 && (
              <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#00C853] motion-safe:animate-pulse" />
            )}
            On the line
          </dt>
          <dd className="font-display text-3xl text-[#17150F] mt-1 tabular-nums">{activeCalls.length}</dd>
          <dd className="text-xs text-[#6E6556] mt-1">Calls in progress</dd>
        </Card>
        <Card padding="md">
          <dt className="text-xs text-[#6E6556]">Waiting</dt>
          <dd className="font-display text-3xl text-[#17150F] mt-1 tabular-nums">{queuedLeads.length}</dd>
          <dd className="text-xs text-[#6E6556] mt-1">New contacts not yet called (latest 25)</dd>
        </Card>
        <Card padding="md">
          <dt className="text-xs text-[#6E6556]">Calling window</dt>
          <dd className="font-display text-3xl text-[#17150F] mt-1 tabular-nums">09:00 to 21:00</dd>
          <dd className="text-xs text-[#6E6556] mt-1 flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full ${windowState.open ? 'bg-[#00C853]' : 'bg-[#B26A00]'}`}
            />
            IST, {windowState.open ? 'open now' : 'closed now'} ({windowState.time})
          </dd>
        </Card>
      </dl>

      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : (
        <div className="space-y-8">
          <section className="space-y-3" aria-labelledby="inflight-heading">
            <h2 id="inflight-heading" className="text-sm font-semibold text-[#17150F]">
              Calls in progress
            </h2>

            {activeCalls.length === 0 ? (
              <EmptyState
                compact
                icon={<PhoneCall className="w-5 h-5" aria-hidden="true" />}
                title="No calls right now"
                description="Start a campaign or call a single contact, and live calls will appear here."
              />
            ) : (
              <Card>
                <ul className="divide-y divide-[#E6DFD1]">
                  {activeCalls.map((call) => (
                    <li key={call.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-3 min-w-0">
                        <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#00C853] motion-safe:animate-pulse shrink-0" />
                        <span className="font-mono text-[#17150F]">{call.maskedPhone || call.recipientPhone}</span>
                        <span className="text-[#6E6556] truncate">{call.agent_name || call.agentName || 'Agent'}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-[#6E6556]">
                        <span className="font-mono">
                          {(call.bolna_execution_id || call.bolnaExecutionId || '').substring(0, 12) || 'No execution id'}
                        </span>
                        <Badge variant="success" dot>
                          {String(call.status || '').charAt(0) + String(call.status || '').slice(1).toLowerCase()}
                        </Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </section>

          <section className="space-y-3" aria-labelledby="waiting-heading">
            <h2 id="waiting-heading" className="text-sm font-semibold text-[#17150F]">
              Waiting to be called
            </h2>
            <div className="overflow-x-auto">
              <DataTable
                rowKey={(lead) => lead.id}
                data={queuedLeads}
                emptyTitle="Nobody waiting"
                emptyDescription="Import contacts into a campaign or the Leads page to fill the queue."
                columns={[
                  {
                    key: 'full_name',
                    header: 'Name',
                    render: (lead) => <span className="text-sm text-[#17150F]">{lead.full_name}</span>,
                  },
                  {
                    key: 'phone',
                    header: 'Phone',
                    render: (lead) => (
                      <span className="font-mono text-xs text-[#6E6556]">{lead.maskedPhone || lead.phone_e164}</span>
                    ),
                  },
                  {
                    key: 'campaign',
                    header: 'Campaign',
                    render: (lead) => (
                      <span className="text-sm text-[#6E6556]">{lead.campaign_name || 'Direct import'}</span>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (lead) => (
                      <Badge variant="neutral">
                        {String(lead.status || '').charAt(0) + String(lead.status || '').slice(1).toLowerCase()}
                      </Badge>
                    ),
                  },
                  {
                    key: 'created_at',
                    header: 'Added',
                    render: (lead) => (
                      <span className="text-xs text-[#6E6556] tabular-nums">{formatEventDate(lead.created_at)}</span>
                    ),
                  },
                ]}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
