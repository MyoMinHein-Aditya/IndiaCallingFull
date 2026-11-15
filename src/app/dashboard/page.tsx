'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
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
  const { user, organization, membership, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [metrics, setMetrics] = useState<any>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');
  
  // Track in-flight requests to eliminate duplicate calls
  const inFlightSummaryRef = useRef<string | null>(null);

  const fetchSummary = useCallback(async (range: string, forceRefresh = false) => {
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
  }, [organization, toast]);

  useEffect(() => {
    if (organization) {
      fetchSummary(dateRange);
    }
  }, [organization, dateRange, fetchSummary]);

  if (authLoading || !user || !organization || !membership) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-zinc-500 font-medium tracking-wider uppercase">Loading India Calling Workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#0A0A0A] overflow-hidden">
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
          {/* Welcome & Sync Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-800/60">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                Executive Calling Overview
                {refreshing && <RefreshCw className="w-4 h-4 text-brand animate-spin" />}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Multi-tenant autonomous voice operations for <span className="text-brand font-semibold">{organization.name}</span>
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => fetchSummary(dateRange, true)}
                disabled={refreshing}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-300 hover:text-white transition-all shadow-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-brand' : ''}`} />
                <span>Sync Real-Time</span>
              </button>
            </div>
          </div>

          {loadingMetrics || !metrics ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 animate-pulse">
              {Array.from({ length: 15 }).map((_, idx) => (
                <div key={idx} className="bg-[#121214] border border-zinc-800/80 rounded-xl p-4 h-24" />
              ))}
            </div>
          ) : (
            <>
              {/* Primary 15 Metrics Grid matching PART 5 specification */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {/* Row 1: Calling Metrics */}
                <MetricCard
                  title="Total Calls"
                  value={metrics.totalCalls}
                  description="Lifetime dispatched & received"
                  icon={PhoneCall}
                  variant="default"
                />
                <MetricCard
                  title="Successful Calls"
                  value={metrics.successfulCalls}
                  description="Completed connected conversations"
                  icon={CheckCircle}
                  variant="success"
                />
                <MetricCard
                  title="Failed Calls"
                  value={metrics.failedCalls}
                  description="Carrier or network drop"
                  icon={XCircle}
                  variant="danger"
                />
                <MetricCard
                  title="Cancelled Calls"
                  value={metrics.cancelledCalls}
                  description="Terminated before connection"
                  icon={PhoneMissed}
                  variant="warning"
                />
                <MetricCard
                  title="Rejected Calls"
                  value={metrics.rejectedCalls}
                  description="Declined by recipient"
                  icon={XCircle}
                  variant="warning"
                />

                {/* Row 2: Status & Time Metrics */}
                <MetricCard
                  title="No Answer"
                  value={metrics.noAnswer}
                  description="Ringing with zero response"
                  icon={PhoneMissed}
                  variant="default"
                />
                <MetricCard
                  title="Queued Calls"
                  value={metrics.queuedCalls}
                  description="Pending dialing queue"
                  icon={Hourglass}
                  variant="brand"
                />
                <MetricCard
                  title="Active Calls"
                  value={metrics.activeCalls}
                  description="Currently connected live"
                  icon={Activity}
                  variant="brand"
                />
                <MetricCard
                  title="Total Duration"
                  value={`${Math.floor(metrics.totalDuration / 60)}m ${metrics.totalDuration % 60}s`}
                  description="Verified billable audio time"
                  icon={Clock}
                  variant="default"
                />
                <MetricCard
                  title="Total Leads"
                  value={metrics.totalLeads}
                  description="Imported CRM contact records"
                  icon={Users}
                  variant="default"
                />

                {/* Row 3: Intelligence, Conversion & Agent Metrics */}
                <MetricCard
                  title="Interested Leads"
                  value={metrics.interestedLeads}
                  description="Expressed high buying interest"
                  icon={Award}
                  variant="brand"
                />
                <MetricCard
                  title="Qualified Leads"
                  value={metrics.qualifiedLeads}
                  description="Passed qualification schema"
                  icon={Zap}
                  variant="success"
                />
                <MetricCard
                  title="Appointments"
                  value={metrics.appointments}
                  description="Confirmed calendar bookings"
                  icon={Calendar}
                  variant="success"
                />
                <MetricCard
                  title="Total Agents"
                  value={metrics.totalAgents}
                  description="Configured AI voice bots"
                  icon={Bot}
                  variant="default"
                />
                <MetricCard
                  title="Active Agents"
                  value={metrics.activeAgents}
                  description="Live & enabled for calls"
                  icon={Bot}
                  variant="brand"
                />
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
              <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-brand" />
                    Active Campaigns Summary
                  </h3>
                  <span className="text-xs text-zinc-500">Live Status</span>
                </div>

                {metrics.campaignSummaries.length === 0 ? (
                  <div className="py-8 text-center border border-dashed border-zinc-800/60 rounded-lg">
                    <p className="text-sm font-medium text-zinc-300">No campaigns launched yet</p>
                    <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
                      Create a campaign to deploy voice agents, import leads, and execute autonomous calling workflows.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-zinc-500 border-b border-zinc-800 uppercase tracking-wider font-semibold">
                        <tr>
                          <th className="py-2.5 px-3">Campaign Name</th>
                          <th className="py-2.5 px-3">Agent</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Leads</th>
                          <th className="py-2.5 px-3">Progress</th>
                          <th className="py-2.5 px-3">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/50 text-zinc-300">
                        {metrics.campaignSummaries.map((c: any) => (
                          <tr key={c.id} className="hover:bg-zinc-900/40">
                            <td className="py-2.5 px-3 font-medium text-white">{c.name}</td>
                            <td className="py-2.5 px-3 text-zinc-400">{c.agent_name || 'Unassigned'}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-zinc-800 text-zinc-300">
                                {c.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">{c.total_leads}</td>
                            <td className="py-2.5 px-3">
                              {c.total_leads > 0 ? `${((c.completed_leads / c.total_leads) * 100).toFixed(0)}%` : '0%'}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-500">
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
