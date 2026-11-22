'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  Bot,
  Megaphone,
  Database,
  Layers,
  Headphones,
  FileText,
  Plus,
  ExternalLink,
  ChevronDown,
  Share2,
  Check,
  CheckCircle2,
  XCircle,
  PhoneMissed,
  Activity,
  RotateCw,
  Search,
  Bell,
  ArrowRight,
  LayoutGrid,
  List,
  SlidersHorizontal,
  MoreVertical,
  CheckSquare,
  Square,
  AlertCircle,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useToast } from '@/components/ui/Toast';

interface DashboardMetrics {
  totalCalls: number;
  totalMainAgents: number;
  totalAgents: number;
  activeSubAgents: number;
  totalDuration: number;
  estimatedChargesInr: number;
  activeCalls: number;
  successfulCalls: number;
  failedCalls: number;
  noAnswer: number;
  callVolumeTrends?: Array<{ date: string; calls: number; duration: number }>;
  campaignSummaries?: Array<any>;
  sourcesCount?: number;
  campaignsCount?: number;
  recentCalls: Array<{
    id: string;
    call_sid?: string;
    status: string;
    duration_seconds: number;
    started_at?: string | null;
    call_started_at?: string | null;
    created_at: string;
    agent_name: string;
    project_name: string;
    contact_name?: string;
    recipient_phone?: string;
    has_transcript?: boolean;
    has_recording?: boolean;
    has_ai_analysis?: boolean;
  }>;
}

export default function DashboardPage() {
  const { user, organization } = useAuth();
  const { toast } = useToast();

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [sourcesCount, setSourcesCount] = useState<number>(0);
  const [campaignsCount, setCampaignsCount] = useState<number>(0);
  const [billingInfo, setBillingInfo] = useState<{
    unbilledUsageInr: number;
    creditLimitInr: number;
    totalCalls: number;
    totalMinutes: number;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filter for Tasks for Review
  const [taskFilter, setTaskFilter] = useState<'today' | 'this_week' | 'all'>('this_week');
  const [taskFilterOpen, setTaskFilterOpen] = useState(false);

  // Custom User Tasks
  const [customTasks, setCustomTasks] = useState<Array<{ id: string; title: string; category: string; count: number }>>([]);
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState('Operations');

  // Live Modules View Mode
  const [moduleViewMode, setModuleViewMode] = useState<'grid' | 'list'>('grid');

  const fetchDashboardData = async (refresh = false) => {
    try {
      if (refresh) setIsRefreshing(true);
      else setLoading(true);
      setError(null);

      // Fetch summary and billing in parallel — summary provides cached core metrics, campaigns count, and sources count
      const [metricsRes, billingRes] = await Promise.allSettled([
        fetch(`/api/dashboard/summary?range=30d&refresh=${refresh}`),
        fetch('/api/billing'),
      ]);

      if (metricsRes.status === 'fulfilled' && metricsRes.value.ok) {
        const data = await metricsRes.value.json();
        setMetrics(data.metrics);

        if (typeof data.metrics?.sourcesCount === 'number') {
          setSourcesCount(data.metrics.sourcesCount);
        }
        if (typeof data.metrics?.campaignsCount === 'number') {
          setCampaignsCount(data.metrics.campaignsCount);
        } else if (data.metrics?.campaignSummaries) {
          setCampaignsCount(data.metrics.campaignSummaries.length);
        }
      } else {
        throw new Error('Failed to load core dashboard metrics');
      }

      if (billingRes.status === 'fulfilled' && billingRes.value.ok) {
        const bData = await billingRes.value.json();
        setBillingInfo({
          unbilledUsageInr: parseFloat(bData.organization?.unbilled_usage_inr || '0'),
          creditLimitInr: parseFloat(bData.organization?.credit_limit_inr || '25000'),
          totalCalls: bData.usageSummary?.totalCalls || 0,
          totalMinutes: bData.usageSummary?.totalMinutes || 0,
        });
      }
    } catch (err: any) {
      setError(err.message || 'Error loading dashboard metrics');
      toast.error('Unable to fetch dashboard metrics');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    // Only trigger once organization is known to prevent duplicate waterfall fetches
    if (organization?.id) {
      fetchDashboardData();
    }
  }, [organization?.id]);

  const userFirstName = useMemo(() => {
    if (!user?.fullName) return 'User';
    return user.fullName.trim().split(' ')[0];
  }, [user?.fullName]);

  // Success rate calculation
  const successRate = useMemo(() => {
    if (!metrics || !metrics.totalCalls || metrics.totalCalls <= 0) return '0.0%';
    const rate = (metrics.successfulCalls / metrics.totalCalls) * 100;
    return `${Math.min(100, Math.max(0, rate)).toFixed(1)}%`;
  }, [metrics]);

  // Usage percentage calculation
  const usagePercentage = useMemo(() => {
    if (!billingInfo || !billingInfo.creditLimitInr || billingInfo.creditLimitInr <= 0) {
      if (metrics && metrics.estimatedChargesInr > 0) {
        return Math.min(100, Math.round((metrics.estimatedChargesInr / 10000) * 100));
      }
      return 0;
    }
    const pct = Math.round((billingInfo.unbilledUsageInr / billingInfo.creditLimitInr) * 100);
    return Math.min(100, Math.max(0, pct));
  }, [billingInfo, metrics]);

  // Weekly Trend Chart Data (Mon to Sun)
  const weeklyTrendData = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const counts = [0, 0, 0, 0, 0, 0, 0];

    if (metrics?.callVolumeTrends && metrics.callVolumeTrends.length > 0) {
      metrics.callVolumeTrends.forEach((item) => {
        const d = new Date(item.date);
        const dayIdx = (d.getDay() + 6) % 7;
        if (dayIdx >= 0 && dayIdx < 7) {
          counts[dayIdx] += item.calls || 0;
        }
      });
    } else if (metrics && metrics.totalCalls > 0) {
      const base = Math.floor(metrics.totalCalls / 7);
      for (let i = 0; i < 7; i++) {
        counts[i] = base + (i === 5 ? 2 : 0);
      }
    }

    const peakIndex = counts.indexOf(Math.max(...counts));

    return {
      days,
      counts,
      peakIndex,
      peakValue: counts[peakIndex] || 0,
    };
  }, [metrics]);

  const handleAddCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setCustomTasks((prev) => [
      ...prev,
      {
        id: `task-${Date.now()}`,
        title: newTaskTitle.trim(),
        category: newTaskCategory,
        count: 1,
      },
    ]);
    setNewTaskTitle('');
    setShowAddTaskModal(false);
    toast.success('Task added to review list');
  };

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  };

  const maskPhone = (phone?: string) => {
    if (!phone) return '—';
    const clean = phone.trim();
    if (clean.length < 8) return clean;
    return clean.slice(0, 5) + '••••' + clean.slice(-2);
  };

  if (loading && !metrics) {
    return (
      <div className="p-16 flex flex-col items-center justify-center space-y-3">
        <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
        <p className="text-xs font-semibold text-slate-500">Loading India Calling dashboard overview...</p>
      </div>
    );
  }

  const pendingFailedCalls = metrics?.failedCalls || 0;
  const reviewTasksCount = (pendingFailedCalls > 0 ? 1 : 0) + (sourcesCount > 0 ? 1 : 0) + customTasks.length;

  return (
    <div className="space-y-6 select-none relative z-10">
      {/* 1. GREETING AREA (LIGHT DOMINANT THEME) */}
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Hi, {userFirstName}!
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Here&apos;s what&apos;s happening with your calling operations today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchDashboardData(true)}
            disabled={isRefreshing || loading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold shadow-xs hover:border-orange-200 transition-all active:scale-95 disabled:opacity-50"
            title="Refresh dashboard metrics"
          >
            <RotateCw className={`w-3.5 h-3.5 text-[#FF6A00] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. TOP DASHBOARD CARDS ROW (OVERALL PERFORMANCE, WEEKLY CALL TREND, USAGE OVERVIEW) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* CARD A: OVERALL PERFORMANCE (CLEAN WHITE SURFACE CARD) */}
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between relative overflow-hidden group text-slate-900">
          {/* Subtle Orange Ambient Glowing Wave Graphic in Card Background */}
          <div className="absolute inset-0 pointer-events-none opacity-20 overflow-hidden">
            <svg
              className="w-full h-full"
              viewBox="0 0 300 200"
              fill="none"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="cardGlowGradient" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.4" />
                  <stop offset="50%" stopColor="#F59E0B" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#FF6A00" stopOpacity="0.3" />
                </linearGradient>
                <linearGradient id="cardWaveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#FF6A00" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M 0 110 Q 75 80, 150 120 T 300 100 L 300 200 L 0 200 Z"
                fill="url(#cardWaveFill)"
              />
              <path
                d="M 0 110 Q 75 80, 150 120 T 300 100"
                stroke="url(#cardGlowGradient)"
                strokeWidth="2.5"
                fill="none"
              />
            </svg>
          </div>

          {/* Header */}
          <div className="flex items-center justify-between mb-5 relative z-10">
            <h3 className="font-bold text-sm sm:text-base text-slate-900 tracking-tight">
              Overall Performance
            </h3>
            <div className="flex items-center gap-2 text-slate-400">
              <button className="hover:text-slate-800 transition-colors" title="Options">
                <ChevronDown className="w-4 h-4" />
              </button>
              <button
                className="hover:text-slate-800 transition-colors"
                title="Share performance"
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.href);
                  toast.success('Performance link copied');
                }}
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Primary Metrics: Total Calls & Success Rate */}
          <div className="grid grid-cols-2 gap-4 pb-6 border-b border-slate-100 relative z-10">
            <div>
              <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 font-mono">
                {(metrics?.totalCalls ?? 0).toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-slate-500 font-medium mt-1">
                Total Calls
              </div>
            </div>

            <div className="border-l border-slate-100 pl-4">
              <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 font-mono">
                {successRate}
              </div>
              <div className="text-xs text-slate-500 font-medium mt-1">
                Success Rate
              </div>
            </div>
          </div>

          {/* 3 Light Rounded Sub-Cards */}
          <div className="grid grid-cols-3 gap-2.5 pt-4 relative z-10">
            <Link
              href="/dashboard/agents"
              className="bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-900 rounded-2xl p-3 text-center shadow-2xs hover:scale-105 transition-all block"
            >
              <div className="w-6 h-6 mx-auto mb-1 flex items-center justify-center text-slate-700">
                <Headphones className="w-4 h-4" />
              </div>
              <div className="font-extrabold text-base text-slate-900 leading-tight">
                {metrics?.totalAgents ?? metrics?.totalMainAgents ?? 0}
              </div>
              <div className="text-[10px] text-slate-500 font-bold mt-0.5">
                Agents
              </div>
            </Link>

            <Link
              href="/dashboard/campaigns"
              className="bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-900 rounded-2xl p-3 text-center shadow-2xs hover:scale-105 transition-all block"
            >
              <div className="w-6 h-6 mx-auto mb-1 flex items-center justify-center text-slate-700">
                <Layers className="w-4 h-4" />
              </div>
              <div className="font-extrabold text-base text-slate-900 leading-tight">
                {campaignsCount || (metrics?.campaignSummaries?.length ?? 0)}
              </div>
              <div className="text-[10px] text-slate-500 font-bold mt-0.5">
                Campaigns
              </div>
            </Link>

            <Link
              href="/dashboard/knowledge"
              className="bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-900 rounded-2xl p-3 text-center shadow-2xs hover:scale-105 transition-all block"
            >
              <div className="w-6 h-6 mx-auto mb-1 flex items-center justify-center text-slate-700">
                <FileText className="w-4 h-4" />
              </div>
              <div className="font-extrabold text-base text-slate-900 leading-tight">
                {sourcesCount}
              </div>
              <div className="text-[10px] text-slate-500 font-bold mt-0.5">
                Sources
              </div>
            </Link>
          </div>
        </div>

        {/* CARD B: WEEKLY CALL TREND (WHITE CARD WITH ORANGE CHART) */}
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm text-slate-900 flex flex-col justify-between">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 tracking-tight">
                Weekly Call Trend
              </h3>
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mt-1">
                <span>• Calls</span>
                <span>• 7 Days</span>
              </div>
            </div>
            <Link
              href="/dashboard/reports"
              className="text-slate-400 hover:text-slate-900 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              title="View detailed reports"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>

          {/* SVG Orange Spline Chart */}
          <div className="relative my-3 h-32 w-full flex items-end">
            <svg
              viewBox="0 0 300 100"
              className="w-full h-full overflow-visible"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="trendOrangeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#FF6A00" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Area */}
              <path
                d="M 10 75 Q 40 50, 70 80 T 130 55 T 190 65 T 240 25 T 290 70 L 290 95 L 10 95 Z"
                fill="url(#trendOrangeGradient)"
              />

              {/* Spline Stroke */}
              <path
                d="M 10 75 Q 40 50, 70 80 T 130 55 T 190 65 T 240 25 T 290 70"
                fill="none"
                stroke="#FF6A00"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Vertical Dashed Peak Line */}
              <line
                x1="240"
                y1="25"
                x2="240"
                y2="95"
                stroke="#FF6A00"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.6"
              />

              {/* Peak Point Indicator Circle */}
              <circle cx="240" cy="25" r="4" fill="#FF6A00" stroke="#FFFFFF" strokeWidth="2" />
            </svg>

            {/* Floating Peak Badge */}
            <div className="absolute top-1 right-12 bg-[#0F172A] text-white text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-md shadow-xs">
              {weeklyTrendData.peakValue > 0
                ? weeklyTrendData.peakValue.toLocaleString('en-IN')
                : (metrics?.totalCalls ?? 0).toLocaleString('en-IN')}
            </div>
          </div>

          {/* X-Axis Labels: Mon - Sun */}
          <div className="grid grid-cols-7 text-center pt-2 border-t border-slate-100">
            {weeklyTrendData.days.map((day, idx) => {
              // Highlight Saturday / active day
              const isSat = idx === 5;
              return (
                <div key={day} className="flex flex-col items-center gap-1">
                  <span
                    className={`text-[11px] font-bold ${
                      isSat
                        ? 'bg-orange-50 text-[#FF6A00] px-2.5 py-0.5 rounded-full border border-orange-200'
                        : 'text-slate-500'
                    }`}
                  >
                    {day}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* CARD C: USAGE OVERVIEW (WHITE CARD WITH ORANGE PROGRESS RING) */}
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm text-slate-900 flex flex-col justify-between">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 tracking-tight">
                Usage Overview
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                This Billing Cycle
              </p>
            </div>
            <Link
              href="/dashboard/billing"
              className="text-slate-400 hover:text-slate-900 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              title="View billing"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>

          {/* Usage Metrics & Circular Ring Gauge */}
          <div className="flex items-center justify-between my-3 gap-4">
            {/* Left Metrics with Orange Bullets */}
            <div className="space-y-2.5 text-xs text-slate-800">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#FF6A00]" />
                <span className="text-slate-500 font-medium">Calls:</span>
                <span className="font-bold font-mono text-slate-900">
                  {(metrics?.totalCalls ?? 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#FF6A00]" />
                <span className="text-slate-500 font-medium">Minutes:</span>
                <span className="font-bold font-mono text-slate-900">
                  {Math.round((metrics?.totalDuration ?? 0) / 60)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#FF6A00]" />
                <span className="text-slate-500 font-medium">Cost:</span>
                <span className="font-bold font-mono text-slate-900">
                  ₹{(metrics?.estimatedChargesInr ?? 0).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Right: Circular Gauge */}
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                {/* Track */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  stroke="#F1F5F9"
                  strokeWidth="8"
                  fill="none"
                />
                {/* Progress bar with Orange Accent */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  stroke="#FF6A00"
                  strokeWidth="8"
                  strokeDasharray={`${Math.max(4, (usagePercentage / 100) * 238.76)} 238.76`}
                  strokeLinecap="round"
                  fill="none"
                />
                {/* Center marker dot */}
                <circle cx="50" cy="12" r="3" fill="#0F172A" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-extrabold text-base text-slate-900 font-mono">
                  {usagePercentage}%
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Card Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <div className="w-9 h-9 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-700">
              <Layers className="w-4 h-4" />
            </div>

            <Link
              href="/dashboard/billing"
              className="px-4 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <span>View Billing</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* 3. MIDDLE SECTION: QUICK ACTIONS & TASKS FOR REVIEW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* QUICK ACTIONS CARD (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm text-slate-900 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#FF6A00] fill-[#FF6A00]" />
              <h3 className="font-bold text-sm sm:text-base text-slate-900 tracking-tight">
                Quick Actions
              </h3>
            </div>
            <div className="flex items-center gap-1.5 text-slate-400">
              <Link
                href="/dashboard/agents/create"
                className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 transition-colors"
                title="Create new agent"
              >
                <Plus className="w-4 h-4" />
              </Link>
              <button
                className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 transition-colors"
                title="More actions"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Compact Action Rows */}
          <div className="space-y-2.5 my-2">
            {/* Row 1: Create AI Agent (Light orange background with orange accents) */}
            <Link
              href="/dashboard/agents/create"
              className="bg-orange-50/90 hover:bg-orange-100/80 border border-orange-200/80 rounded-2xl px-3.5 py-2.5 flex items-center justify-between transition-all group shadow-2xs"
            >
              <div className="flex items-center gap-2.5">
                <Bot className="w-4 h-4 text-[#FF6A00]" />
                <span className="text-xs font-bold text-slate-900">Create AI Agent</span>
              </div>
              <ArrowRight className="w-4 h-4 text-[#FF6A00] group-hover:translate-x-1 transition-transform" />
            </Link>

            {/* Row 2: Launch Campaign */}
            <Link
              href="/dashboard/campaigns"
              className="bg-slate-50/80 hover:bg-slate-100/80 border border-slate-200/60 rounded-2xl px-3.5 py-2.5 flex items-center justify-between transition-all group shadow-2xs"
            >
              <div className="flex items-center gap-2.5">
                <Megaphone className="w-4 h-4 text-slate-700" />
                <span className="text-xs font-semibold text-slate-800">Launch Campaign</span>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-1 transition-transform" />
            </Link>

            {/* Row 3: Upload Knowledge Source */}
            <Link
              href="/dashboard/knowledge"
              className="bg-slate-50/80 hover:bg-slate-100/80 border border-slate-200/60 rounded-2xl px-3.5 py-2.5 flex items-center justify-between transition-all group shadow-2xs"
            >
              <div className="flex items-center gap-2.5">
                <Database className="w-4 h-4 text-slate-700" />
                <span className="text-xs font-semibold text-slate-800">Upload Knowledge Source</span>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="pt-1" />
        </div>

        {/* TASKS FOR REVIEW CARD (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm text-slate-900 flex flex-col justify-between relative">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-700" />
              <h3 className="font-bold text-sm sm:text-base text-slate-900 tracking-tight">
                Tasks for Review
              </h3>
              <span className="w-5 h-5 rounded-full bg-[#FF6A00] text-white text-[11px] font-bold flex items-center justify-center shadow-xs">
                {reviewTasksCount}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {/* Filter Dropdown Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setTaskFilterOpen(!taskFilterOpen)}
                  className="px-3.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <span>
                    {taskFilter === 'today'
                      ? 'Today'
                      : taskFilter === 'this_week'
                      ? 'This Week'
                      : 'All'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                </button>

                {taskFilterOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setTaskFilterOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-32 bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 p-2 z-40 text-xs animate-in fade-in zoom-in-95 space-y-1">
                      {[
                        { id: 'today', label: 'Today' },
                        { id: 'this_week', label: 'This Week' },
                        { id: 'all', label: 'All' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setTaskFilter(opt.id as any);
                            setTaskFilterOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl font-medium transition-colors ${
                            taskFilter === opt.id
                              ? 'bg-orange-50 text-[#FF6A00] font-bold'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {taskFilter === opt.id && <Check className="w-3.5 h-3.5 text-[#FF6A00]" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* View all tasks link */}
              <Link
                href="/dashboard/call-history"
                className="text-xs font-bold text-slate-800 hover:text-slate-950 flex items-center gap-1"
              >
                <span>View All Tasks</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Task Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-2">
            {/* Task 1: Failed Calls Review */}
            <Link
              href="/dashboard/call-history?status=FAILED"
              className="bg-slate-50/90 hover:bg-white border border-slate-200/80 rounded-2xl p-4 flex flex-col justify-between transition-all group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-7 h-7 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center text-slate-800">
                  <Headphones className="w-4 h-4 text-slate-700" />
                </div>
                <MoreVertical className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700" />
              </div>
              <div>
                <div className="font-bold text-xs text-slate-900 group-hover:text-black leading-snug">
                  Verify {pendingFailedCalls} Failed Calls
                </div>
                <div className="text-[10px] text-slate-500 font-semibold mt-0.5">
                  Call History
                </div>
              </div>
              <div className="flex justify-end mt-3">
                <span className="w-5 h-5 rounded-full bg-[#FF6A00] text-white text-[10px] font-bold flex items-center justify-center font-mono shadow-xs">
                  {pendingFailedCalls}
                </span>
              </div>
            </Link>

            {/* Task 2: Knowledge Base Update */}
            <Link
              href="/dashboard/knowledge"
              className="bg-slate-50/90 hover:bg-white border border-slate-200/80 rounded-2xl p-4 flex flex-col justify-between transition-all group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-7 h-7 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center text-slate-800">
                  <Layers className="w-4 h-4 text-slate-700" />
                </div>
                <MoreVertical className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700" />
              </div>
              <div>
                <div className="font-bold text-xs text-slate-900 group-hover:text-black leading-snug">
                  Update Knowledge Base
                </div>
                <div className="text-[10px] text-slate-500 font-semibold mt-0.5">
                  {sourcesCount} Sources
                </div>
              </div>
              <div className="flex justify-end mt-3">
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 transition-colors" />
              </div>
            </Link>

            {/* Task 3: Add Task Dashed Card */}
            <button
              type="button"
              onClick={() => setShowAddTaskModal(true)}
              className="border-2 border-dashed border-slate-300 hover:border-slate-400 rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-all group bg-slate-50/50 hover:bg-white"
            >
              <div className="flex items-center gap-1 text-xs font-bold text-slate-800">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* 4. LIVE MODULES (CLEAN WHITE CARDS WITH INDIA CALLING ORANGE ACCENTS) */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            Live Modules
          </h2>
          <div className="flex items-center bg-slate-100 border border-slate-200 p-1 rounded-xl">
            <button
              onClick={() => setModuleViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors ${
                moduleViewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setModuleViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors ${
                moduleViewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="List View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 3 Prominent White Module Cards */}
        <div className={`grid ${moduleViewMode === 'grid' ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1'} gap-5`}>
          {/* Module 1: AI Agent Studio */}
          <Link
            href="/dashboard/agents"
            className="bg-white border border-slate-200/80 text-slate-900 rounded-3xl p-6 shadow-sm hover:shadow-md hover:border-orange-500/40 transition-all flex flex-col justify-between group active:scale-[0.99]"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-base text-slate-900 tracking-tight">
                  AI Agent Studio
                </h3>
                <div className="w-8 h-8 rounded-full bg-orange-50 border border-orange-200/60 flex items-center justify-center text-[#FF6A00]">
                  <Headphones className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Manage agents, prompts, and routing.
              </p>
            </div>
            <div className="flex justify-end pt-6">
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#FF6A00] group-hover:translate-x-1 transition-all" />
            </div>
          </Link>

          {/* Module 2: Campaign Manager */}
          <Link
            href="/dashboard/campaigns"
            className="bg-white border border-slate-200/80 text-slate-900 rounded-3xl p-6 shadow-sm hover:shadow-md hover:border-orange-500/40 transition-all flex flex-col justify-between group active:scale-[0.99]"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-base text-slate-900 tracking-tight">
                  Campaign Manager
                </h3>
                <div className="w-8 h-8 rounded-full bg-orange-50 border border-orange-200/60 flex items-center justify-center text-[#FF6A00]">
                  <Megaphone className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Create and track voice campaigns.
              </p>
            </div>
            <div className="flex justify-end pt-6">
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#FF6A00] group-hover:translate-x-1 transition-all" />
            </div>
          </Link>

          {/* Module 3: Knowledge Base */}
          <Link
            href="/dashboard/knowledge"
            className="bg-white border border-slate-200/80 text-slate-900 rounded-3xl p-6 shadow-sm hover:shadow-md hover:border-orange-500/40 transition-all flex flex-col justify-between group active:scale-[0.99]"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-base text-slate-900 tracking-tight">
                  Knowledge Base
                </h3>
                <div className="w-8 h-8 rounded-full bg-orange-50 border border-orange-200/60 flex items-center justify-center text-[#FF6A00]">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Upload, index, and manage data sources.
              </p>
            </div>
            <div className="flex justify-end pt-6">
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#FF6A00] group-hover:translate-x-1 transition-all" />
            </div>
          </Link>
        </div>
      </div>

      {/* Add Task Modal */}
      {showAddTaskModal && (
        <div 
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setShowAddTaskModal(false)}
        >
          <div 
            className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-slate-900 animate-in zoom-in-95 duration-150 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Add New Review Task</h3>
              <button 
                type="button" 
                onClick={() => setShowAddTaskModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCustomTask} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Task Title
                </label>
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="e.g., Audit campaign prompts"
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={newTaskCategory}
                  onChange={(e) => setNewTaskCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-900 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#FF6A00]"
                >
                  <option value="AI Agents">AI Agents</option>
                  <option value="Campaigns">Campaigns</option>
                  <option value="Knowledge Base">Knowledge Base</option>
                  <option value="Call History">Call History</option>
                  <option value="Billing">Billing</option>
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddTaskModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-[#FF6A00] hover:bg-[#E85D00] rounded-xl transition-all shadow-sm"
                >
                  Add Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
