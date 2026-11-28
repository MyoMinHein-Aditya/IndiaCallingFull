'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  RotateCw,
  Flame,
  Zap,
  Snowflake,
  AlertCircle,
  FileText,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  PageHeader,
  Skeleton,
  MetricCardSkeleton,
  TableSkeleton,
} from '@/components/ui';
import { formatEventDateTime } from '@/lib/utils/dateTime';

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

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="AI Lead Intelligence & Conversation Analysis"
        subtitle="Aggregated conversion funnels, intent detection, and structured parameters extracted across all calls."
        breadcrumbs={[
          { label: 'Leads Pipeline', href: '/dashboard/leads' },
          { label: 'AI Conversation Intelligence' },
        ]}
        badge={
          <Badge variant="orange" icon={<Sparkles className="w-3 h-3" />}>
            Intelligence
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchAnalysis}
            disabled={loading}
            leftIcon={
              <RotateCw
                className={`w-3.5 h-3.5 ${
                  loading ? 'animate-spin text-[#EA580C]' : ''
                }`}
              />
            }
          >
            Refresh Analysis
          </Button>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-3">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
        <div className="text-[#71717A] text-xs">No analysis data available.</div>
      ) : (
        <div className="space-y-6">
          {/* Funnel Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card padding="md">
              <div className="text-xs font-medium text-[#71717A]">
                Total Leads Ingested
              </div>
              <div className="text-2xl font-bold text-[#18181B] mt-1 font-mono">
                {data.funnel?.totalLeads ?? 0}
              </div>
              <div className="text-[11px] text-[#71717A] mt-1">
                Multi-tenant database records
              </div>
            </Card>

            <Card padding="md">
              <div className="text-xs font-medium text-[#71717A]">
                Contacted via Voice
              </div>
              <div className="text-2xl font-bold text-[#2563EB] mt-1 font-mono">
                {data.funnel?.contacted ?? 0}
              </div>
              <div className="text-[11px] text-[#2563EB] mt-1">
                {data.funnel?.contactRate ?? 0}% contact rate
              </div>
            </Card>

            <Card padding="md">
              <div className="text-xs font-medium text-[#71717A]">
                Positive Interest
              </div>
              <div className="text-2xl font-bold text-[#EA580C] mt-1 font-mono">
                {data.funnel?.interested ?? 0}
              </div>
              <div className="text-[11px] text-[#EA580C] mt-1">
                {data.funnel?.interestRate ?? 0}% interest rate
              </div>
            </Card>

            <Card padding="md">
              <div className="text-xs font-medium text-[#71717A]">
                Fully Qualified Leads
              </div>
              <div className="text-2xl font-bold text-[#16A34A] mt-1 font-mono">
                {data.funnel?.qualified ?? 0}
              </div>
              <div className="text-[11px] text-[#16A34A] mt-1">
                {data.funnel?.qualificationRate ?? 0}% conversion
              </div>
            </Card>
          </div>

          {/* Lead Qualification Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card padding="md" className="border-[#FED7AA] bg-[#FFF7ED]/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#C2410C] flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[#EA580C]" />
                  HOT Leads (Immediate Action)
                </span>
                <span className="text-xl font-bold text-[#EA580C] font-mono">
                  {data.qualifications?.HOT || 0}
                </span>
              </div>
              <p className="text-xs text-[#71717A] leading-relaxed">
                Prospects expressing immediate purchase intent, confirmed budgets, or requested instant manager callback.
              </p>
            </Card>

            <Card padding="md" className="border-[#FDE68A] bg-[#FFFBEB]/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#B45309] flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[#D97706]" />
                  WARM Leads (Nurture)
                </span>
                <span className="text-xl font-bold text-[#D97706] font-mono">
                  {data.qualifications?.WARM || 0}
                </span>
              </div>
              <p className="text-xs text-[#71717A] leading-relaxed">
                Connected calls with high engagement and questions about pricing, requiring automated follow-up.
              </p>
            </Card>

            <Card padding="md" className="border-[#BFDBFE] bg-[#EFF6FF]/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
                  <Snowflake className="w-4 h-4 text-[#2563EB]" />
                  COLD / Not Interested
                </span>
                <span className="text-xl font-bold text-[#2563EB] font-mono">
                  {data.qualifications?.COLD || 0}
                </span>
              </div>
              <p className="text-xs text-[#71717A] leading-relaxed">
                Short calls or prospects with low engagement; automatically deprioritized from immediate outreach.
              </p>
            </Card>
          </div>

          {/* Sentiment Distribution */}
          <Card padding="md" className="space-y-3">
            <div className="text-sm font-semibold text-[#18181B]">
              Audience Sentiment Distribution
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <Badge variant="success" dot>
                Positive ({data.sentiments?.POSITIVE || 0})
              </Badge>
              <Badge variant="neutral" dot>
                Neutral ({data.sentiments?.NEUTRAL || 0})
              </Badge>
              <Badge variant="error" dot>
                Negative ({data.sentiments?.NEGATIVE || 0})
              </Badge>
            </div>
          </Card>

          {/* Recent Extractions Table */}
          <div className="space-y-3">
            <div className="text-sm font-semibold text-[#18181B] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#EA580C]" />
              <span>Latest Analyzed Call Extractions</span>
            </div>

            <DataTable
              rowKey={(call: any) => call.id}
              data={data.recentExtractions || []}
              emptyTitle="No analyzed calls recorded yet"
              emptyDescription="Complete voice calls to see structured AI extractions here."
              columns={[
                {
                  key: 'lead_name',
                  header: 'Lead',
                  render: (call: any) => (
                    <span className="font-semibold text-[#18181B] text-xs">
                      {call.lead_name || 'Prospect'}
                    </span>
                  ),
                },
                {
                  key: 'agent_name',
                  header: 'Agent',
                  render: (call: any) => (
                    <span className="text-xs text-[#71717A]">
                      {call.agent_name || 'AI Voice'}
                    </span>
                  ),
                },
                {
                  key: 'intent',
                  header: 'Intent',
                  render: (call: any) => (
                    <span className="text-xs text-[#18181B] capitalize">
                      {call.intent || 'Inquiry'}
                    </span>
                  ),
                },
                {
                  key: 'qualification_status',
                  header: 'Qualification',
                  render: (call: any) => (
                    <Badge
                      variant={
                        call.qualification_status === 'HOT'
                          ? 'orange'
                          : call.qualification_status === 'WARM'
                          ? 'warning'
                          : call.qualification_status === 'COLD'
                          ? 'info'
                          : 'success'
                      }
                    >
                      {call.qualification_status}
                    </Badge>
                  ),
                },
                {
                  key: 'extraction_data',
                  header: 'Extracted Parameters',
                  render: (call: any) => (
                    <span className="font-mono text-[11px] text-[#71717A] block max-w-xs truncate">
                      {call.extraction_data
                        ? JSON.stringify(call.extraction_data)
                        : '—'}
                    </span>
                  ),
                },
                {
                  key: 'start_time',
                  header: 'Date',
                  render: (call: any) => (
                    <span className="text-xs text-[#71717A] whitespace-nowrap">
                      {call.start_time
                        ? formatEventDateTime(call.start_time)
                        : 'Recent'}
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
