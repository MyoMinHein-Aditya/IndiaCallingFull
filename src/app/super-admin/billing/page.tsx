'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  IndianRupee,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RefreshCw,
  FileText,
  Building2,
  CreditCard,
  X,
  Plus,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  Receipt,
  Eye,
  ArrowUpDown,
  PhoneCall,
  Calendar,
  ChevronLeft
} from 'lucide-react';
import { MetricCardSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  billingCycle: string;
  periodStart: string;
  periodEnd: string;
  totalCalls: number;
  billableMinutes: number;
  subtotalInr: number;
  taxRatePercent: number;
  taxInr: number;
  totalAmountInr: number;
  amountPaidInr: number;
  outstandingBalanceInr: number;
  status: string;
  issueDate: string;
  dueDate: string;
  paidAt?: string;
  paymentReference?: string;
  itemizedCharges: Array<{
    description?: string;
    units?: string;
    rateInr?: number;
    amountInr?: number;
    amount?: number;
    rate?: number;
    quantity?: number;
    callId?: string;
    recipientPhone?: string;
    status?: string;
    durationSeconds?: number;
    billableMinutes?: number;
  }>;
}

interface BillingData {
  summary: {
    totalBilledInr: number;
    totalCollectedInr: number;
    totalOutstandingInr: number;
    unbilledUsageInr: number;
    invoicesCount: number;
  };
  invoices: InvoiceItem[];
  total: number;
  page: number;
  limit: number;
}

interface OrganizationOption {
  id: string;
  name: string;
  slug?: string;
}

interface UnbilledUsagePreview {
  organization: {
    id: string;
    name: string;
    slug: string;
    ratePerMin: number;
    unbilledUsageInr: number;
    creditLimitInr: number;
    billingCycle: string;
    supportCategory?: string | null;
    supportChargeInr?: number;
  };
  unbilledCallsCount: number;
  billableMinutes: number;
  durationSeconds: number;
  callUsageAmountInr?: number;
  supportChargesInr?: number;
  subtotalInr: number;
  taxRatePercent: number;
  estimatedTaxInr: number;
  estimatedTotalInr: number;
  periodStart: string;
  periodEnd: string;
}

export default function SuperAdminBillingPage() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [organizationFilter, setOrganizationFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('issue_date');
  const [sortOrder, setSortOrder] = useState<'DESC' | 'ASC'>('DESC');
  const [page, setPage] = useState(1);
  const limit = 10;

  // Real organizations list
  const [orgOptions, setOrgOptions] = useState<OrganizationOption[]>([]);

  // Modals state
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceItem | null>(null);
  const [viewInvoice, setViewInvoice] = useState<InvoiceItem | null>(null);
  const [paymentRef, setPaymentRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Generate Invoice Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [invoiceMode, setInvoiceMode] = useState<'USAGE' | 'CUSTOM'>('USAGE');
  const [unbilledPreview, setUnbilledPreview] = useState<UnbilledUsagePreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [createForm, setCreateForm] = useState({
    organizationId: '',
    invoiceNumber: '',
    subtotalInr: '',
    periodStart: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    periodEnd: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    description: 'Enterprise AI Telephony Usage',
  });

  // Fetch real organizations for filter and modal dropdowns
  const fetchOrganizations = useCallback(async () => {
    try {
      const res = await fetch('/api/super-admin/organizations?limit=100');
      if (res.ok) {
        const d = await res.json();
        const list = (d.organizations || []).map((o: any) => ({
          id: o.id,
          name: o.name,
          slug: o.slug,
        }));
        setOrgOptions(list);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const loadBilling = useCallback(async () => {
    try {
      setRefreshing(true);
      setError(null);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (organizationFilter !== 'ALL') params.set('organizationId', organizationFilter);
      if (sortBy) params.set('sortBy', sortBy);
      if (sortOrder) params.set('sortOrder', sortOrder);
      params.set('page', page.toString());
      params.set('limit', limit.toString());

      const res = await fetch(`/api/super-admin/billing?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load billing overview from database');
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Error fetching billing overview');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter, organizationFilter, sortBy, sortOrder, page]);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  // When changing filters, reset to page 1
  function handleStatusChange(val: string) {
    setStatusFilter(val);
    setPage(1);
  }

  function handleOrgFilterChange(val: string) {
    setOrganizationFilter(val);
    setPage(1);
  }

  function handleSortChange(field: string) {
    if (sortBy === field) {
      setSortOrder(prev => (prev === 'DESC' ? 'ASC' : 'DESC'));
    } else {
      setSortBy(field);
      setSortOrder('DESC');
    }
    setPage(1);
  }

  // Fetch unbilled usage for selected org in invoice generation modal
  async function fetchUnbilledForOrg(orgId: string) {
    if (!orgId) {
      setUnbilledPreview(null);
      return;
    }
    try {
      setLoadingPreview(true);
      const res = await fetch(`/api/super-admin/billing?action=GET_UNBILLED_USAGE&organizationId=${orgId}`);
      if (res.ok) {
        const preview = await res.json();
        setUnbilledPreview(preview);
        if (preview.subtotalInr > 0) {
          setCreateForm(prev => ({
            ...prev,
            subtotalInr: preview.subtotalInr.toString(),
            periodStart: preview.periodStart.split('T')[0],
            periodEnd: preview.periodEnd.split('T')[0],
          }));
        }
      } else {
        setUnbilledPreview(null);
      }
    } catch {
      setUnbilledPreview(null);
    } finally {
      setLoadingPreview(false);
    }
  }

  async function openCreateInvoiceModal() {
    setShowCreateModal(true);
    setInvoiceMode('USAGE');
    const defaultOrgId = orgOptions[0]?.id || '';
    setCreateForm(prev => ({
      ...prev,
      organizationId: defaultOrgId,
      subtotalInr: '',
      invoiceNumber: '',
      dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    }));
    if (defaultOrgId) {
      fetchUnbilledForOrg(defaultOrgId);
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!createForm.organizationId) {
      setNotification({ type: 'error', message: 'Target organization is required.' });
      return;
    }

    try {
      setSubmitting(true);

      if (invoiceMode === 'USAGE') {
        // Auto-generate invoice directly from actual unbilled usage
        const hasUnbilled = unbilledPreview && (unbilledPreview.unbilledCallsCount > 0 || (unbilledPreview.supportChargesInr || 0) > 0);
        if (!hasUnbilled) {
          throw new Error('No unbilled call usage or support charges found for this organization. Choose "Custom Platform Charge" mode to issue a custom service invoice.');
        }

        const res = await fetch('/api/super-admin/billing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'GENERATE_FROM_USAGE',
            organizationId: createForm.organizationId,
            dueDate: createForm.dueDate,
          }),
        });

        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Failed to generate invoice from unbilled calls');

        setNotification({
          type: 'success',
          message: `Official invoice ${d.invoice.invoice_number} (₹${parseFloat(d.invoice.total_amount_inr).toFixed(2)}) generated from ${d.invoice.total_calls} unbilled calls.`,
        });
      } else {
        // Custom invoice creation
        if (!createForm.subtotalInr || parseFloat(createForm.subtotalInr) <= 0) {
          throw new Error('Valid subtotal amount is required.');
        }

        const subtotal = parseFloat(createForm.subtotalInr);
        const res = await fetch('/api/super-admin/billing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'CREATE_INVOICE',
            organizationId: createForm.organizationId,
            invoiceNumber: createForm.invoiceNumber.trim() || undefined,
            subtotalInr: subtotal,
            periodStart: createForm.periodStart,
            periodEnd: createForm.periodEnd,
            dueDate: createForm.dueDate,
            itemizedCharges: [
              {
                description: createForm.description || 'Voice AI Telephony & Platform Usage',
                amount: subtotal,
                rate: 5.00,
                quantity: Math.max(1, Math.round(subtotal / 5.00)),
              },
            ],
          }),
        });

        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Failed to create platform invoice');

        setNotification({
          type: 'success',
          message: `Platform invoice ${d.invoice.invoice_number} (₹${parseFloat(d.invoice.total_amount_inr).toFixed(2)}) created successfully!`,
        });
      }

      setShowCreateModal(false);
      loadBilling();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkPaid() {
    if (!selectedInvoice) return;
    try {
      setSubmitting(true);
      const res = await fetch('/api/super-admin/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'MARK_PAID',
          invoiceId: selectedInvoice.id,
          paymentReference: paymentRef.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to update invoice payment');
      }

      setNotification({
        type: 'success',
        message: `Invoice ${selectedInvoice.invoiceNumber} verified and marked as PAID. Outstanding balance updated to ₹0.00.`,
      });
      setSelectedInvoice(null);
      setPaymentRef('');
      loadBilling();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  function formatPeriod(startStr: string, endStr: string) {
    try {
      const s = new Date(startStr);
      const e = new Date(endStr);
      const sDay = s.getDate();
      const sMonth = s.toLocaleString('en-IN', { month: 'short' });
      const eDay = e.getDate();
      const eMonth = e.toLocaleString('en-IN', { month: 'short' });
      const eYear = e.getFullYear();
      return `${sDay} ${sMonth} – ${eDay} ${eMonth} ${eYear}`;
    } catch {
      return 'Current Period';
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / limit)) : 1;

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
        <TableSkeleton rows={8} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-slate-900 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Platform Billing & Invoices
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Database Connected
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Canonical multi-tenant accounts receivable, verified GST tax invoices, and live payment settlements from PostgreSQL.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            onClick={openCreateInvoiceModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-4 py-2 text-xs font-bold text-white shadow-sm transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Generate Platform Invoice
          </button>
          <button
            onClick={loadBilling}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#FF6A00] ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Notifications */}
      {notification && (
        <div className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
          notification.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-700 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Summary Cards (100% Dynamic from Database) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Invoiced */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Invoiced</span>
            <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-[#FF6A00] border border-orange-200/60">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            ₹{data?.summary.totalBilledInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data?.summary.invoicesCount || 0} canonical invoice{data?.summary.invoicesCount === 1 ? '' : 's'} issued
          </p>
        </div>

        {/* Total Collected */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Collected</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-200/60">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-emerald-600">
            ₹{data?.summary.totalCollectedInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Verified bank payments & UTRs</p>
        </div>

        {/* Outstanding Balance */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Outstanding Balance</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600 border border-amber-200/60">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#FF6A00]">
            ₹{data?.summary.totalOutstandingInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Unsettled receivables pending</p>
        </div>

        {/* Net Unbilled Usage */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Net Unbilled Usage</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center text-sky-600 border border-sky-200/60">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-sky-600">
            ₹{data?.summary.unbilledUsageInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Uninvoiced call minutes in flight</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by invoice number or organization name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadBilling()}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#FF6A00] focus:outline-none transition-colors shadow-2xs"
          />
        </div>

        {/* Organization Filter */}
        <div className="w-full md:w-56">
          <select
            value={organizationFilter}
            onChange={(e) => handleOrgFilterChange(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700 focus:border-[#FF6A00] focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="ALL">All Organizations</option>
            {orgOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div className="w-full md:w-44">
          <select
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700 focus:border-[#FF6A00] focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="ISSUED">Issued / Unpaid</option>
            <option value="PAID">Paid</option>
            <option value="OVERDUE">Overdue</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
          </select>
        </div>

        {/* Sort Options */}
        <div className="w-full md:w-48">
          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(':');
              setSortBy(field);
              setSortOrder(order as 'ASC' | 'DESC');
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700 focus:border-[#FF6A00] focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="issue_date:DESC">Issue Date (Newest)</option>
            <option value="issue_date:ASC">Issue Date (Oldest)</option>
            <option value="due_date:ASC">Due Date (Earliest)</option>
            <option value="total_amount_inr:DESC">Amount (Highest)</option>
            <option value="total_amount_inr:ASC">Amount (Lowest)</option>
            <option value="billable_minutes:DESC">Billable Mins (Highest)</option>
          </select>
        </div>
      </div>

      {/* Dynamic Invoice Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-sm text-slate-900">
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#FF6A00]" />
              Tenant Invoices & Receivables Ledger
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live transactional records from PostgreSQL with audit verification
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full font-semibold self-start sm:self-auto">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Financial Audit Protected
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200 text-[10px] tracking-wider select-none">
              <tr>
                <th className="py-3 px-3.5">Invoice #</th>
                <th className="py-3 px-3.5">Organization</th>
                <th className="py-3 px-3.5">Billing Period</th>
                <th className="py-3 px-3.5 text-right">Billable Mins</th>
                <th className="py-3 px-3.5 text-right">Total Amount</th>
                <th className="py-3 px-3.5 text-right">Amount Paid</th>
                <th className="py-3 px-3.5 text-right">Balance Due</th>
                <th className="py-3 px-3.5 text-center">Status</th>
                <th className="py-3 px-3.5 text-right">Due Date</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {data?.invoices && data.invoices.length > 0 ? (
                data.invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Invoice Number */}
                    <td className="py-3 px-3.5 font-mono font-bold text-slate-900">
                      <span className="text-[#FF6A00] hover:underline cursor-pointer" onClick={() => setViewInvoice(inv)}>
                        {inv.invoiceNumber}
                      </span>
                    </td>

                    {/* Organization */}
                    <td className="py-3 px-3.5">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#FF6A00] shrink-0" />
                        <div>
                          <p className="font-bold text-slate-900">{inv.organizationName}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{inv.organizationSlug}</p>
                        </div>
                      </div>
                    </td>

                    {/* Billing Period */}
                    <td className="py-3 px-3.5 text-slate-600 whitespace-nowrap">
                      {formatPeriod(inv.periodStart, inv.periodEnd)}
                    </td>

                    {/* Billable Minutes */}
                    <td className="py-3 px-3.5 text-right font-semibold text-slate-800">
                      {inv.billableMinutes} min
                    </td>

                    {/* Total Amount */}
                    <td className="py-3 px-3.5 text-right font-bold text-slate-900">
                      ₹{inv.totalAmountInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>

                    {/* Amount Paid */}
                    <td className="py-3 px-3.5 text-right font-semibold text-emerald-700">
                      ₹{inv.amountPaidInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>

                    {/* Balance Due */}
                    <td className="py-3 px-3.5 text-right font-bold text-[#FF6A00]">
                      ₹{inv.outstandingBalanceInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3.5 text-center">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        inv.status === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : inv.status === 'OVERDUE'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : inv.status === 'PARTIALLY_PAID'
                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {inv.status}
                      </span>
                    </td>

                    {/* Due Date */}
                    <td className="py-3 px-3.5 text-right text-slate-500 whitespace-nowrap">
                      {new Date(inv.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setViewInvoice(inv)}
                          title="View Invoice Details"
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer shadow-2xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>

                        {inv.status !== 'PAID' ? (
                          <button
                            onClick={() => setSelectedInvoice(inv)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors shadow-2xs cursor-pointer"
                          >
                            <CreditCard className="h-3 w-3" />
                            Mark Paid
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-semibold px-2">Settled</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Receipt className="h-8 w-8 text-slate-300" />
                      <p className="font-semibold text-sm text-slate-800">No Invoices Found in Database</p>
                      <p className="text-xs text-slate-500">
                        {search || statusFilter !== 'ALL' || organizationFilter !== 'ALL'
                          ? 'No invoices match your current search and filter criteria.'
                          : 'No platform invoices have been generated yet.'}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {data && data.total > 0 && (
          <div className="p-4 border-t border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              Showing <span className="font-bold text-slate-900">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-bold text-slate-900">{Math.min(page * limit, data.total)}</span> of{' '}
              <span className="font-bold text-slate-900">{data.total}</span> invoices
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <span className="px-2 font-semibold text-slate-700">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MARK PAID MODAL */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-[#E7E0D5] bg-white p-6 shadow-2xl text-[#292524]">
            <div className="flex items-center justify-between pb-4 border-b border-[#E7E0D5]">
              <h3 className="text-base font-bold text-[#292524] flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                Confirm Payment Settlement
              </h3>
              <button onClick={() => setSelectedInvoice(null)} className="text-[#78716C] hover:text-[#292524] cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-[#78716C]">Invoice:</span>
                <span className="font-mono font-bold text-[#292524]">{selectedInvoice.invoiceNumber}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-[#78716C]">Organization:</span>
                <span className="font-semibold text-[#292524]">{selectedInvoice.organizationName}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-[#78716C]">Outstanding Due:</span>
                <span className="font-bold text-emerald-700 text-sm">
                  ₹{selectedInvoice.outstandingBalanceInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="pt-2">
                <label className="block text-[#292524] font-semibold mb-1.5">
                  Payment Reference / UTR Number <span className="text-[#FF6A00]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. UTR1948204928, NEFT-8392, IMPS-9482"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-3.5 py-2 text-[#292524] placeholder-stone-400 focus:border-[#FF6A00] focus:bg-white focus:outline-none font-mono"
                />
                <p className="text-[10px] text-[#78716C] mt-1">
                  Settles this invoice in both the Super Admin console and the Organization Portal.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#E7E0D5]">
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#57534E] hover:bg-stone-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMarkPaid}
                disabled={submitting}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
              >
                {submitting ? 'Settling...' : 'Confirm Paid'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW INVOICE DETAILS MODAL */}
      {viewInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#E7E0D5] bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto text-[#292524]">
            <div className="flex items-center justify-between pb-4 border-b border-[#E7E0D5]">
              <div>
                <h3 className="text-base font-bold text-[#292524] flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-center">
                    <Receipt className="h-4 w-4 text-[#FF6A00]" />
                  </div>
                  Invoice Details: {viewInvoice.invoiceNumber}
                </h3>
                <p className="text-xs text-[#78716C] mt-0.5">
                  Issued to {viewInvoice.organizationName} ({viewInvoice.organizationSlug})
                </p>
              </div>
              <button onClick={() => setViewInvoice(null)} className="text-[#78716C] hover:text-[#292524] cursor-pointer p-1 rounded-lg hover:bg-[#F7F5F0]">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Meta Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 border-b border-[#E7E0D5] text-xs">
              <div>
                <span className="text-[#78716C] block">Status:</span>
                <span className={`inline-block mt-1 font-bold px-2.5 py-0.5 rounded-full text-[10px] ${
                  viewInvoice.status === 'PAID'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {viewInvoice.status}
                </span>
              </div>
              <div>
                <span className="text-[#78716C] block">Billing Period:</span>
                <span className="font-semibold text-[#292524] block mt-1">
                  {formatPeriod(viewInvoice.periodStart, viewInvoice.periodEnd)}
                </span>
              </div>
              <div>
                <span className="text-[#78716C] block">Issue Date:</span>
                <span className="font-semibold text-[#292524] block mt-1">
                  {new Date(viewInvoice.issueDate).toLocaleDateString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[#78716C] block">Due Date:</span>
                <span className="font-semibold text-[#292524] block mt-1">
                  {new Date(viewInvoice.dueDate).toLocaleDateString('en-IN')}
                </span>
              </div>
            </div>

            {/* Usage Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 border border-[#E7E0D5] text-xs bg-[#FAF7F2] rounded-2xl px-4 my-3">
              <div>
                <span className="text-[#78716C] block text-[11px]">Total Connected Calls:</span>
                <span className="font-bold text-[#292524] text-sm">{viewInvoice.totalCalls} calls</span>
              </div>
              <div>
                <span className="text-[#78716C] block text-[11px]">Billable Telephony Duration:</span>
                <span className="font-bold text-[#292524] text-sm">{viewInvoice.billableMinutes} minutes</span>
              </div>
              <div>
                <span className="text-[#78716C] block text-[11px]">Payment Reference:</span>
                <span className="font-mono text-[#292524] text-xs font-semibold">{viewInvoice.paymentReference || 'None recorded'}</span>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="py-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#78716C] mb-2">Itemized Charges</h4>
              <div className="border border-[#E7E0D5] rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F5F0] text-[#78716C] border-b border-[#E7E0D5] text-[10px] font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 text-right">Units / Mins</th>
                      <th className="py-2.5 px-3 text-right">Rate</th>
                      <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D5] text-[#292524] bg-white">
                    {viewInvoice.itemizedCharges && viewInvoice.itemizedCharges.length > 0 ? (
                      viewInvoice.itemizedCharges.map((item, idx) => (
                        <tr key={idx} className="hover:bg-[#FAF7F2]/60">
                          <td className="py-2.5 px-3 font-medium text-[#292524]">
                            {item.description || (item.callId ? `Call to ${item.recipientPhone || 'Recipient'}` : 'Telephony Usage')}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#78716C]">
                            {item.units || (item.billableMinutes ? `${item.billableMinutes} min` : item.quantity || '—')}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#78716C]">
                            {item.rateInr ? `₹${item.rateInr.toFixed(2)}/min` : item.rate ? `₹${item.rate.toFixed(2)}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[#292524]">
                            ₹{(item.amountInr !== undefined ? item.amountInr : item.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="py-2.5 px-3 font-medium text-[#292524]">Voice AI Telephony Usage</td>
                        <td className="py-2.5 px-3 text-right text-[#78716C]">{viewInvoice.billableMinutes} min</td>
                        <td className="py-2.5 px-3 text-right text-[#78716C]">
                          ₹{(viewInvoice.billableMinutes > 0 ? (viewInvoice.subtotalInr / viewInvoice.billableMinutes) : 5.00).toFixed(2)}/min
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-[#292524]">
                          ₹{viewInvoice.subtotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Financial Summary */}
            <div className="pt-3 pb-1 border-t border-[#E7E0D5] space-y-1.5 text-xs">
              <div className="flex justify-between text-[#78716C]">
                <span>Pre-Tax Subtotal:</span>
                <span className="font-semibold text-[#292524]">
                  ₹{viewInvoice.subtotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-[#78716C]">
                <span>GST Tax (CGST 9% + SGST 9% = 18%):</span>
                <span className="font-semibold text-[#292524]">
                  ₹{viewInvoice.taxInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between font-bold text-sm text-[#292524] pt-1.5 border-t border-[#E7E0D5]">
                <span>Total Invoice Amount:</span>
                <span className="text-base text-[#292524]">₹{viewInvoice.totalAmountInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Amount Paid / Settled:</span>
                <span>₹{viewInvoice.amountPaidInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between font-bold text-[#FF6A00] text-sm">
                <span>Remaining Balance Due:</span>
                <span>₹{viewInvoice.outstandingBalanceInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#E7E0D5] mt-4">
              <button
                type="button"
                onClick={() => setViewInvoice(null)}
                className="rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] hover:bg-stone-200 px-5 py-2 text-xs font-semibold text-[#57534E] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GENERATE PLATFORM INVOICE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-[#E7E0D5] bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto text-[#292524]">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7E0D5]">
              <div>
                <h3 className="text-base font-bold text-[#292524]">Generate Platform Invoice</h3>
                <p className="text-xs text-[#78716C] mt-0.5">
                  Persists an official invoice with GST breakdown, updating ledger & organization views.
                </p>
              </div>
              <button onClick={() => setShowCreateModal(false)} className="text-[#78716C] hover:text-[#292524] cursor-pointer p-1 rounded-lg hover:bg-[#F7F5F0]">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mode Toggle */}
            <div className="flex rounded-2xl bg-[#F7F5F0] p-1 my-4 border border-[#E7E0D5]">
              <button
                type="button"
                onClick={() => setInvoiceMode('USAGE')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  invoiceMode === 'USAGE'
                    ? 'bg-white text-[#FF6A00] shadow-xs'
                    : 'text-[#78716C] hover:text-[#292524]'
                }`}
              >
                From Unbilled Call Usage
              </button>
              <button
                type="button"
                onClick={() => setInvoiceMode('CUSTOM')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  invoiceMode === 'CUSTOM'
                    ? 'bg-white text-[#FF6A00] shadow-xs'
                    : 'text-[#78716C] hover:text-[#292524]'
                }`}
              >
                Custom Platform Charge
              </button>
            </div>

            <form onSubmit={handleCreateInvoice} className="space-y-4 text-xs">
              {/* Organization Selection */}
              <div>
                <label className="block text-[#292524] font-semibold mb-1">Target Organization *</label>
                <select
                  required
                  value={createForm.organizationId}
                  onChange={(e) => {
                    const orgId = e.target.value;
                    setCreateForm({ ...createForm, organizationId: orgId });
                    fetchUnbilledForOrg(orgId);
                  }}
                  className="w-full rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-3.5 py-2.5 text-[#292524] focus:border-[#FF6A00] focus:bg-white focus:outline-none cursor-pointer"
                >
                  <option value="" disabled>Select an organization...</option>
                  {orgOptions.map(o => (
                    <option key={o.id} value={o.id}>{o.name} ({o.id})</option>
                  ))}
                </select>
              </div>

              {/* Real Unbilled Preview Banner */}
              {loadingPreview ? (
                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center gap-2 text-[#78716C]">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#FF6A00]" />
                  <span>Checking database for unbilled call records &amp; support fees...</span>
                </div>
              ) : unbilledPreview ? (
                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-[#292524] flex items-center gap-1.5">
                      <PhoneCall className="h-3.5 w-3.5 text-[#FF6A00]" />
                      Unbilled Call Telephony:
                    </span>
                    <span className="font-bold text-[#FF6A00]">
                      {unbilledPreview.unbilledCallsCount} unbilled call{unbilledPreview.unbilledCallsCount === 1 ? '' : 's'} ({unbilledPreview.billableMinutes} min @ ₹5.00/min)
                    </span>
                  </div>
                  {(unbilledPreview.supportChargesInr || 0) > 0 && (
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E7E0D5]/60">
                      <span className="text-[#57534E]">Support Charge ({unbilledPreview.organization.supportCategory || 'Custom'}):</span>
                      <span className="font-semibold text-[#292524]">₹{(unbilledPreview.supportChargesInr || 0).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#E7E0D5] text-[11px] text-[#78716C]">
                    <div>
                      <span>Pre-Tax Subtotal:</span>
                      <p className="font-bold text-[#292524]">₹{unbilledPreview.subtotalInr.toFixed(2)}</p>
                    </div>
                    <div>
                      <span>GST 18%:</span>
                      <p className="font-bold text-[#292524]">₹{unbilledPreview.estimatedTaxInr.toFixed(2)}</p>
                    </div>
                    <div>
                      <span>Total Invoice:</span>
                      <p className="font-bold text-emerald-700">₹{unbilledPreview.estimatedTotalInr.toFixed(2)}</p>
                    </div>
                  </div>
                  {unbilledPreview.unbilledCallsCount === 0 && (unbilledPreview.supportChargesInr || 0) === 0 && (
                    <p className="text-[10px] text-amber-700 font-medium">
                      Notice: Zero unbilled calls or support fees found for this organization. To issue a custom subscription or setup invoice, switch to &quot;Custom Platform Charge&quot;.
                    </p>
                  )}
                </div>
              ) : null}

              {/* Mode-specific Fields */}
              {invoiceMode === 'CUSTOM' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[#292524] font-semibold mb-1">Subtotal Amount (₹ Excl. Tax) *</label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        placeholder="e.g. 5000.00"
                        value={createForm.subtotalInr}
                        onChange={(e) => setCreateForm({ ...createForm, subtotalInr: e.target.value })}
                        className="w-full rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:bg-white focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[#292524] font-semibold mb-1">Custom Invoice Number</label>
                      <input
                        type="text"
                        placeholder="Auto-generated if empty"
                        value={createForm.invoiceNumber}
                        onChange={(e) => setCreateForm({ ...createForm, invoiceNumber: e.target.value })}
                        className="w-full rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:bg-white focus:outline-none font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[#292524] font-semibold mb-1">Billing Period Start *</label>
                      <input
                        type="date"
                        required
                        value={createForm.periodStart}
                        onChange={(e) => setCreateForm({ ...createForm, periodStart: e.target.value })}
                        className="w-full rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[#292524] font-semibold mb-1">Billing Period End *</label>
                      <input
                        type="date"
                        required
                        value={createForm.periodEnd}
                        onChange={(e) => setCreateForm({ ...createForm, periodEnd: e.target.value })}
                        className="w-full rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#292524] font-semibold mb-1">Item Description</label>
                    <input
                      type="text"
                      placeholder="e.g. Enterprise Voice AI Telephony & Platform Retainer"
                      value={createForm.description}
                      onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                      className="w-full rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:bg-white focus:outline-none"
                    />
                  </div>
                </>
              )}

              {/* Due Date (Common) */}
              <div>
                <label className="block text-[#292524] font-semibold mb-1">Payment Due Date *</label>
                <input
                  type="date"
                  required
                  value={createForm.dueDate}
                  onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
                  className="w-full rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex justify-end gap-2 pt-4 border-t border-[#E7E0D5]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#57534E] hover:bg-stone-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || (invoiceMode === 'USAGE' && (!unbilledPreview || (unbilledPreview.unbilledCallsCount === 0 && (unbilledPreview.supportChargesInr || 0) === 0)))}
                  className="rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-5 py-2 text-xs font-bold text-white transition-colors shadow-md shadow-[#FF6A00]/20 disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Processing...'
                    : invoiceMode === 'USAGE'
                    ? 'Generate from Unbilled Usage'
                    : 'Issue Custom Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
