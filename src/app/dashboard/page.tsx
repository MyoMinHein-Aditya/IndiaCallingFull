'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  CheckCircle,
  XCircle,
  PhoneMissed,
  Clock,
  Users,
  Award,
  Calendar,
  Bot,
  Zap,
  RefreshCw,
  Hourglass,
  Activity,
  Layers,
  Phone,
  BookOpen,
  Sparkles,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { OutcomeChart } from '@/components/dashboard/OutcomeChart';
import { VolumeTrends } from '@/components/dashboard/VolumeTrends';
import { ConversionFunnel } from '@/components/dashboard/ConversionFunnel';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/components/auth/AuthProvider';

export default function DashboardPage() {
  const { user, organization, membership, loading: authLoading, refreshAuth } = useAuth();
  const { toast } = useToast();
  const [metrics, setMetrics] = useState<any>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');
  const [activeMode, setActiveMode] = useState<'outbound' | 'inbound'>('outbound');

  // Track in-flight requests to eliminate duplicate calls
  const inFlightSummaryRef = useRef<string | null>(null);

  const fetchSummary = useCallback(
    async (range: string, forceRefresh = false) => {
      if (!organization) return;
      const requestKey = `${range}_${forceRefresh}`;
      if (inFlightSummaryRef.current === requestKey) return;
      inFlightSummaryRef.current = requestKey;

      try {
        if (forceRefresh) setRefreshing(true);
        const url = `/api/dashboard/summary?range=${range}${forceRefresh ? '&refresh=true' : ''}`;
        const res = await fetch(url);

        if (!res.ok) {
          throw new Error('Failed to fetch dashboard metrics');
        }

        const data = await res.json();
        setMetrics(data.metrics);

        if (forceRefresh) {
          const cacheHeader = res.headers.get('X-Cache') || 'MISS';
          const latency = res.headers.get('X-Response-Time') || '';
          toast.success(`Dashboard synchronized (${cacheHeader} ${latency})`);
        }
      } catch (err: any) {
        console.error('Metrics fetch error:', err);
        toast.error(err.message || 'Error loading dashboard');
      } finally {
        setLoadingMetrics(false);
        setRefreshing(false);
        inFlightSummaryRef.current = null;
      }
    },
    [organization, toast]
  );

  useEffect(() => {
    if (organization) {
      fetchSummary(dateRange);
    }
  }, [organization, dateRange, fetchSummary]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#FF6A00] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-stone-500 font-medium tracking-wider uppercase">
            Loading India Calling Workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !organization || !membership) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <XCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-semibold text-stone-900">Session Expired or Unable to Load Workspace</h3>
            <p className="text-xs text-stone-500 mt-1">
              Could not retrieve user or organization profile. Please sign in again.
            </p>
          </div>
          <div className="flex gap-2 justify-center pt-2">
            <button
              onClick={() => refreshAuth()}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition"
            >
              Retry
            </button>
            <Link
              href="/login"
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] text-white transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#FAF7F2] overflow-hidden">
      {/* Sidebar Navigation */}
      <Sidebar
        user={user}
        organization={organization}
        role={membership.role}
        permissions={membership.permissions}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <Header
          organization={organization}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
        />

        {/* Scrollable Dashboard View */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Top Banner & Action Header matching Screenshot 4 */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div>
              {/* Organization and Industry Pill Tag */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF2E5] text-[#C2410C] border border-[#FFD8BF] mb-2.5">
                <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
                <span>
                  {organization.displayName || organization.name} • {organization.industry}
                </span>
              </div>

              <h2 className="text-2xl font-bold tracking-tight text-stone-900 flex items-center gap-2">
                Business Communication Desk
                {refreshing && <RefreshCw className="w-4 h-4 text-[#FF6A00] animate-spin" />}
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 mt-1 max-w-2xl leading-relaxed">
                Multi-industry voice automation: Outbound Calling Agent for speed-to-lead and Inbound Virtual Receptionist for customer front desk.
              </p>
            </div>

            {/* Top Action CTAs */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/dashboard/calls"
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#EBE6DC] hover:bg-[#FAF7F2] text-xs font-semibold text-stone-700 transition-all duration-150 active:scale-95 shadow-sm"
              >
                <Phone className="w-3.5 h-3.5 text-[#FF6A00]" />
                <span>Test AI Receptionist</span>
              </Link>
              <Link
                href="/dashboard/knowledge"
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#EBE6DC] hover:bg-[#FAF7F2] text-xs font-semibold text-stone-700 transition-all duration-150 active:scale-95 shadow-sm"
              >
                <BookOpen className="w-3.5 h-3.5 text-stone-500" />
                <span>Setup &amp; Knowledge Base</span>
              </Link>
              <Link
                href="/dashboard/campaigns"
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#18181B] hover:bg-black text-white text-xs font-semibold transition-all duration-150 active:scale-95 shadow-sm"
              >
                <Zap className="w-3.5 h-3.5 text-[#FF6A00]" />
                <span>Quick Dispatch</span>
              </Link>
            </div>
          </div>

          {/* Activity Banner */}
          <div className="flex items-center justify-between text-xs font-semibold tracking-wider uppercase text-stone-400 pt-2 border-t border-[#EBE6DC]">
            <span>VERIFIED ACTIVITY &amp; TELEPHONY METRICS (REAL DATABASE DATA)</span>
            <span className="font-mono text-[11px] text-stone-500 lowercase">
              organization: {organization.slug || organization.id}
            </span>
          </div>

          {loadingMetrics || !metrics ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 animate-pulse">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={idx} className="bg-white border border-[#EBE6DC] rounded-2xl p-4 h-24" />
              ))}
            </div>
          ) : (
            <>
              {/* Primary 10 Metrics Grid matching Screenshot 4 */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {/* Row 1: Calling Metrics */}
                <MetricCard
                  title="TOTAL CALLS"
                  value={metrics.totalCalls}
                  description="AI voice interactions"
                  icon={PhoneCall}
                  variant="brand"
                />
                <MetricCard
                  title="SUCCESSFUL CALLS"
                  value={metrics.successfulCalls}
                  description="Connected & completed"
                  icon={CheckCircle}
                  variant="success"
                />
                <MetricCard
                  title="FAILED CALLS"
                  value={metrics.failedCalls}
                  description="Busy, rejected or timeout"
                  icon={XCircle}
                  variant="danger"
                />
                <MetricCard
                  title="QUEUED CALLS"
                  value={metrics.queuedCalls}
                  description="Awaiting dispatch"
                  icon={Clock}
                  variant="warning"
                />
                <MetricCard
                  title="TOTAL CONTACTS"
                  value={metrics.totalLeads}
                  description="Enrolled contacts / CRM"
                  icon={Users}
                  variant="brand"
                />

                {/* Row 2: Capacity & Telephony Metrics */}
                <MetricCard
                  title="TOTAL AGENTS"
                  value={metrics.totalAgents}
                  description="Manage Studio →"
                  icon={Bot}
                  variant="brand"
                />
                <MetricCard
                  title="ACTIVE CAMPAIGNS"
                  value={metrics.campaignSummaries ? metrics.campaignSummaries.length : 0}
                  description="Outbound cadences"
                  icon={Layers}
                  variant="brand"
                />
                <MetricCard
                  title="USAGE DURATION"
                  value={`${Math.floor(metrics.totalDuration / 60)}m`}
                  description="Billable connected voice"
                  icon={Activity}
                  variant="brand"
                />
                <MetricCard
                  title="USAGE COST"
                  value={`₹${((metrics.totalDuration / 60) * (organization.telephonyRatePerMin || 3.5)).toFixed(2)}`}
                  description={`At ₹${(organization.telephonyRatePerMin || 3.5).toFixed(2)}/min pulse`}
                  icon={Award}
                  variant="brand"
                />
                <MetricCard
                  title="AVAILABLE BALANCE"
                  value={`₹${(organization.balanceInr || 0).toFixed(2)}`}
                  description="Local prepaid credits"
                  icon={CheckCircle}
                  variant="teal"
                />
              </div>

              {/* Mode Tabs: Mode A / Mode B matching Screenshot 4 */}
              <div className="flex items-center gap-3 border-b border-[#EBE6DC] pb-2">
                <button
                  onClick={() => setActiveMode('outbound')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-150 ${
                    activeMode === 'outbound'
                      ? 'bg-[#FFF1E6] text-[#EA580C] border border-[#FFD8BF]'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Mode A: Outbound Calling Agent</span>
                  <span className="w-4 h-4 rounded-full bg-orange-200/70 text-[#C2410C] text-[10px] flex items-center justify-center">
                    {metrics.totalAgents || 0}
                  </span>
                </button>

                <button
                  onClick={() => setActiveMode('inbound')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-150 ${
                    activeMode === 'inbound'
                      ? 'bg-[#FFF1E6] text-[#EA580C] border border-[#FFD8BF]'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Mode B: Inbound Virtual Receptionist</span>
                  <span className="w-4 h-4 rounded-full bg-stone-200 text-stone-600 text-[10px] flex items-center justify-center">
                    1
                  </span>
                </button>
              </div>

              {/* Cadence & Compliance Gate Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-[#EBE6DC] rounded-2xl p-4 shadow-sm">
                  <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                    SPEED-TO-LEAD CADENCE
                  </div>
                  <div className="mt-2 text-xl font-bold text-stone-900">&lt; 30 Seconds</div>
                  <p className="mt-1 text-xs text-stone-500">
                    Autonomous outbound callback upon form inquiry
                  </p>
                </div>

                <div className="bg-white border border-[#EBE6DC] rounded-2xl p-4 shadow-sm">
                  <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                    ACTIVE OUTBOUND AGENT
                  </div>
                  <div className="mt-2 text-xl font-bold text-stone-900 truncate">
                    {organization.industry} Voice AI
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    Natural conversational prompt with Indian accent
                  </p>
                </div>

                <div className="bg-white border border-[#EBE6DC] rounded-2xl p-4 shadow-sm">
                  <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                    TRAI CALLING GATE
                  </div>
                  <div className="mt-2 text-xl font-bold text-[#00B853] flex items-center gap-1.5">
                    <ShieldCheck className="w-5 h-5 text-[#00B853]" />
                    <span>09:00 - 21:00 IST</span>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    Automatic compliance enforcement &amp; DNC check
                  </p>
                </div>
              </div>

              {/* Analytics Visualizations Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <OutcomeChart
                  outcomes={metrics.callOutcomes}
                  totalCalls={metrics.totalCalls}
                />
                <VolumeTrends trends={metrics.callVolumeTrends} />
              </div>

              {/* Conversion & Activity Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ConversionFunnel
                  totalLeads={metrics.totalLeads}
                  interestedLeads={metrics.interestedLeads}
                  qualifiedLeads={metrics.qualifiedLeads}
                  appointments={metrics.appointments}
                />
                <RecentActivity activities={metrics.recentActivity} />
              </div>

              {/* Campaign Summary Table */}
              <div className="bg-white border border-[#EBE6DC] rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#FF6A00]" />
                    Active Campaigns Summary
                  </h3>
                  <Link
                    href="/dashboard/campaigns"
                    className="text-xs font-semibold text-[#FF6A00] hover:underline"
                  >
                    View All Campaigns →
                  </Link>
                </div>

                {metrics.campaignSummaries.length === 0 ? (
                  <div className="py-8 text-center border border-dashed border-[#EBE6DC] rounded-xl bg-[#FAF7F2]/50">
                    <p className="text-sm font-medium text-stone-700">No campaigns launched yet</p>
                    <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
                      Create a campaign to deploy voice agents, import leads, and execute autonomous calling workflows.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-stone-500 border-b border-[#EBE6DC] uppercase tracking-wider font-semibold">
                        <tr>
                          <th className="py-2.5 px-3">Campaign Name</th>
                          <th className="py-2.5 px-3">Agent</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Leads</th>
                          <th className="py-2.5 px-3">Progress</th>
                          <th className="py-2.5 px-3">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBE6DC] text-stone-700">
                        {metrics.campaignSummaries.map((c: any) => (
                          <tr key={c.id} className="hover:bg-[#FAF7F2] transition-colors">
                            <td className="py-2.5 px-3 font-semibold text-stone-900">{c.name}</td>
                            <td className="py-2.5 px-3 text-stone-600">{c.agent_name || 'Unassigned'}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-emerald-50 text-[#00B853] border border-emerald-200">
                                {c.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-medium">{c.total_leads}</td>
                            <td className="py-2.5 px-3">
                              {c.total_leads > 0 ? `${((c.completed_leads / c.total_leads) * 100).toFixed(0)}%` : '0%'}
                            </td>
                            <td className="py-2.5 px-3 text-stone-400">
                              {new Date(c.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
