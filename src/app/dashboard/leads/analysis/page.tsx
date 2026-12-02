'use client';

import React, { useState, useEffect } from 'react';
import { Sparkles, RotateCw, Flame, Zap, Snowflake, AlertCircle } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  PageHeader,
  Skeleton,
  MetricCardSkeleton,
  TableSkeleton,
} from '@/components/ui';
import { formatEventDateTime } from '@/lib/utils/dateTime';
import { MetricCard } from '@/components/dashboard/MetricCard';

export default function LeadAnalysisPage() {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalysis = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/leads/analysis');
      if (!res.ok) throw new Error('Failed to load lead analysis');
      const d = await res.json();
      setData(d);
    } catch (err: any) {
      setError(err.message || 'Error loading analysis');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalysis();
  }, []);

  const sentimentTotal =
    (data?.sentiments?.POSITIVE || 0) + (data?.sentiments?.NEUTRAL || 0) + (data?.sentiments?.NEGATIVE || 0);

  const tiers = [
    {
      key: 'HOT',
      label: 'Hot',
      icon: Flame,
      iconClass: 'text-[#E65C00]',
      body: 'Clear intent to buy, a confirmed budget or a request to speak to someone now. Follow up first.',
    },
    {
      key: 'WARM',
      label: 'Warm',
      icon: Zap,
      iconClass: 'text-[#B26A00]',
      body: 'Engaged conversations with questions about pricing or timing. Worth a scheduled follow-up.',
    },
    {
      key: 'COLD',
      label: 'Cold',
      icon: Snowflake,
      iconClass: 'text-[#2F5E8C]',
      body: 'Short calls or low engagement. Moved down the outreach queue automatically.',
    },
  ] as const;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Lead analysis"
        subtitle="What your calls revealed: contact and interest rates, lead temperature, sentiment and the details extracted from each conversation."
        breadcrumbs={[
          { label: 'Leads', href: '/dashboard/leads' },
          { label: 'Lead analysis' },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchAnalysis}
            disabled={loading}
            leftIcon={
              <RotateCw
                className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`}
                aria-hidden="true"
              />
            }
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            We couldn&apos;t load the analysis. {error}.
          </span>
          <Button variant="outline" size="sm" onClick={fetchAnalysis}>
            Try again
          </Button>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} padding="md" className="space-y-3">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-3 w-full" />
              </Card>
            ))}
          </div>
          <TableSkeleton rows={5} cols={6} />
        </div>
      ) : !data ? (
        !error && (
          <EmptyState
            icon={<Sparkles className="w-5 h-5" aria-hidden="true" />}
            title="No analysis yet"
            description="Analysis appears once calls have connected and been processed."
          />
        )
      ) : (
        <div className="space-y-6">
          {/* Funnel */}
          <section aria-label="Lead funnel" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <MetricCard
              title="Leads"
              value={(data.funnel?.totalLeads ?? 0).toLocaleString('en-IN')}
              description="All lead records in this workspace"
              href="/dashboard/leads"
            />
            <MetricCard
              title="Contacted"
              value={(data.funnel?.contacted ?? 0).toLocaleString('en-IN')}
              meter={Number(data.funnel?.contactRate ?? 0)}
              description={`${data.funnel?.contactRate ?? 0}% reached by phone`}
            />
            <MetricCard
              title="Interested"
              value={(data.funnel?.interested ?? 0).toLocaleString('en-IN')}
              meter={Number(data.funnel?.interestRate ?? 0)}
              description={`${data.funnel?.interestRate ?? 0}% showed interest`}
            />
            <MetricCard
              title="Qualified"
              value={(data.funnel?.qualified ?? 0).toLocaleString('en-IN')}
              meter={Number(data.funnel?.qualificationRate ?? 0)}
              description={`${data.funnel?.qualificationRate ?? 0}% converted to qualified`}
            />
          </section>

          {/* Temperature tiers */}
          <section aria-label="Lead temperature" className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tiers.map((tier) => (
              <Card key={tier.key} padding="md" className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-[#17150F] flex items-center gap-2">
                    <tier.icon className={`w-4 h-4 ${tier.iconClass}`} aria-hidden="true" />
                    {tier.label}
                  </h2>
                  <span className="font-display text-[28px] leading-none text-[#17150F] tabular-nums">
                    {data.qualifications?.[tier.key] || 0}
                  </span>
                </div>
                <p className="text-xs text-[#6E6556] leading-relaxed">{tier.body}</p>
              </Card>
            ))}
          </section>

          {/* Sentiment */}
          <Card padding="md" className="space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#17150F]">Sentiment</h2>
              <span className="text-xs text-[#6E6556] tabular-nums">
                {sentimentTotal.toLocaleString('en-IN')} analysed {sentimentTotal === 1 ? 'call' : 'calls'}
              </span>
            </div>
            {sentimentTotal === 0 ? (
              <p className="text-sm text-[#6E6556]">No sentiment data yet.</p>
            ) : (
              <>
                <div
                  className="h-2.5 w-full rounded-full overflow-hidden flex gap-[2px] bg-[#F5F1E8]"
                  role="img"
                  aria-label={`Positive ${data.sentiments?.POSITIVE || 0}, neutral ${data.sentiments?.NEUTRAL || 0}, negative ${data.sentiments?.NEGATIVE || 0}`}
                >
                  {[
                    { n: data.sentiments?.POSITIVE || 0, c: '#FF6A00' },
                    { n: data.sentiments?.NEUTRAL || 0, c: '#C4B8A2' },
                    { n: data.sentiments?.NEGATIVE || 0, c: '#6E6556' },
                  ]
                    .filter((x) => x.n > 0)
                    .map((x, i) => (
                      <div key={i} style={{ width: `${(x.n / sentimentTotal) * 100}%`, backgroundColor: x.c }} className="h-full" />
                    ))}
                </div>
                <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  {[
                    { label: 'Positive', n: data.sentiments?.POSITIVE || 0, c: '#FF6A00' },
                    { label: 'Neutral', n: data.sentiments?.NEUTRAL || 0, c: '#C4B8A2' },
                    { label: 'Negative', n: data.sentiments?.NEGATIVE || 0, c: '#6E6556' },
                  ].map((x) => (
                    <li key={x.label} className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: x.c }} aria-hidden="true" />
                      <span className="text-[#17150F]">{x.label}</span>
                      <span className="tabular-nums text-[#6E6556]">{x.n}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          {/* Recent extractions */}
          <section className="space-y-3" aria-labelledby="extractions-heading">
            <div>
              <h2 id="extractions-heading" className="font-display text-xl text-[#17150F]">
                Recently analysed calls
              </h2>
              <p className="text-sm text-[#6E6556]">Intent, temperature and the details captured from each call.</p>
            </div>

            <DataTable
              rowKey={(call: any) => call.id}
              data={data.recentExtractions || []}
              emptyTitle="No analysed calls yet"
              emptyDescription="When a call connects and is processed, its extracted details appear here."
              columns={[
                {
                  key: 'lead_name',
                  header: 'Lead',
                  render: (call: any) => (
                    <span className="font-medium text-[#17150F]">{call.lead_name || 'Unknown contact'}</span>
                  ),
                },
                {
                  key: 'agent_name',
                  header: 'Agent',
                  render: (call: any) => <span className="text-[#6E6556]">{call.agent_name || 'AI agent'}</span>,
                },
                {
                  key: 'intent',
                  header: 'Intent',
                  render: (call: any) =>
                    call.intent ? (
                      <span className="text-[#17150F] capitalize">{call.intent}</span>
                    ) : (
                      <span className="text-[#A3998A]">—</span>
                    ),
                },
                {
                  key: 'qualification_status',
                  header: 'Temperature',
                  render: (call: any) =>
                    call.qualification_status ? (
                      <Badge
                        variant={
                          call.qualification_status === 'HOT'
                            ? 'orange'
                            : call.qualification_status === 'WARM'
                              ? 'warning'
                              : call.qualification_status === 'COLD'
                                ? 'info'
                                : 'neutral'
                        }
                      >
                        {String(call.qualification_status).charAt(0) +
                          String(call.qualification_status).slice(1).toLowerCase()}
                      </Badge>
                    ) : (
                      <span className="text-[#A3998A]">—</span>
                    ),
                },
                {
                  key: 'extraction_data',
                  header: 'Extracted details',
                  render: (call: any) => {
                    const ex = call.extraction_data;
                    if (!ex || typeof ex !== 'object') {
                      return <span className="text-[#A3998A]">—</span>;
                    }
                    const entries = Object.entries(ex).filter(
                      ([, v]) => v !== null && v !== undefined && v !== '' && typeof v !== 'object'
                    );
                    if (entries.length === 0) {
                      return (
                        <span className="text-[11px] text-[#6E6556] block max-w-xs truncate">
                          {JSON.stringify(ex)}
                        </span>
                      );
                    }
                    return (
                      <span className="text-xs text-[#6E6556] block max-w-sm line-clamp-2" title={JSON.stringify(ex)}>
                        {entries
                          .slice(0, 4)
                          .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`)
                          .join('; ')}
                      </span>
                    );
                  },
                },
                {
                  key: 'start_time',
                  header: 'Date',
                  render: (call: any) => (
                    <span className="text-xs text-[#6E6556] whitespace-nowrap tabular-nums">
                      {call.start_time ? formatEventDateTime(call.start_time) : '—'}
                    </span>
                  ),
                },
              ]}
            />
          </section>
        </div>
      )}
    </div>
  );
}
