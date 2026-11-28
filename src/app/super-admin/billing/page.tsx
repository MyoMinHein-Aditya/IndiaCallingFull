'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  IndianRupee,
  Search,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  FileText,
  Building2,
  CreditCard,
  X,
  Plus,
  ShieldCheck,
  Receipt,
  Eye,
  PhoneCall,
} from 'lucide-react';
import {
  PageHeader,
  Card,
  Badge,
  Button,
  DataTable,
  Modal,
  FormField,
  Input,
  Select,
  Tabs,
  EmptyState,
  MetricCardSkeleton,
  TableSkeleton,
} from '@/components/ui';
import type { DataTableColumn, TabItem } from '@/components/ui';
import { formatEventDate, formatInOrgTimezone } from '@/lib/utils/dateTime';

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

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [organizationFilter, setOrganizationFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('issue_date');
  const [sortOrder, setSortOrder] = useState<'DESC' | 'ASC'>('DESC');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [orgOptions, setOrgOptions] = useState<OrganizationOption[]>([]);

  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceItem | null>(null);
  const [viewInvoice, setViewInvoice] = useState<InvoiceItem | null>(null);
  const [paymentRef, setPaymentRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [invoiceMode, setInvoiceMode] = useState<string>('USAGE');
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error fetching billing overview';
      setError(msg);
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

  function handleStatusChange(val: string) {
    setStatusFilter(val);
    setPage(1);
  }

  function handleOrgFilterChange(val: string) {
    setOrganizationFilter(val);
    setPage(1);
  }

  async function fetchUnbilledForOrg(orgId: string) {
    if (!orgId) {
      setUnbilledPreview(null);
      return;
    }
    try {
      setLoadingPreview(true);
      const res = await fetch(
        `/api/super-admin/billing?action=GET_UNBILLED_USAGE&organizationId=${orgId}`
      );
      if (res.ok) {
        const preview = await res.json();
        setUnbilledPreview(preview);
        if (preview.subtotalInr > 0) {
          setCreateForm((prev) => ({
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
    setCreateForm((prev) => ({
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
        const hasUnbilled =
          unbilledPreview &&
          (unbilledPreview.unbilledCallsCount > 0 ||
            (unbilledPreview.supportChargesInr || 0) > 0);
        if (!hasUnbilled) {
          throw new Error(
            'No unbilled call usage or support charges found for this organization. Choose "Custom Platform Charge" mode to issue a custom service invoice.'
          );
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
          message: `Official invoice ${d.invoice.invoice_number} (₹${parseFloat(
            d.invoice.total_amount_inr
          ).toFixed(2)}) generated from ${d.invoice.total_calls} unbilled calls.`,
        });
      } else {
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
                rate: 5.0,
                quantity: Math.max(1, Math.round(subtotal / 5.0)),
              },
            ],
          }),
        });

        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Failed to create platform invoice');

        setNotification({
          type: 'success',
          message: `Platform invoice ${d.invoice.invoice_number} (₹${parseFloat(
            d.invoice.total_amount_inr
          ).toFixed(2)}) created successfully!`,
        });
      }

      setShowCreateModal(false);
      loadBilling();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error creating invoice';
      setNotification({ type: 'error', message: msg });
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error marking invoice paid';
      setNotification({ type: 'error', message: msg });
    } finally {
      setSubmitting(false);
    }
  }

  function formatPeriod(startStr: string, endStr: string) {
    try {
      const sPart = formatInOrgTimezone(startStr, { day: 'numeric', month: 'short' });
      const ePart = formatInOrgTimezone(endStr, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      return `${sPart} – ${ePart}`;
    } catch {
      return 'Current Period';
    }
  }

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

  const columns: DataTableColumn<InvoiceItem>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (inv) => (
        <button
          type="button"
          onClick={() => setViewInvoice(inv)}
          className="font-mono text-xs font-semibold text-[#EA580C] hover:underline"
        >
          {inv.invoiceNumber}
        </button>
      ),
    },
    {
      key: 'organizationName',
      header: 'Organization',
      render: (inv) => (
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#EA580C] shrink-0" />
          <div>
            <p className="font-semibold text-xs text-[#18181B]">{inv.organizationName}</p>
            <p className="text-[11px] text-[#71717A] font-mono">{inv.organizationSlug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Billing Period',
      render: (inv) => (
        <span className="text-xs text-[#71717A] whitespace-nowrap">
          {formatPeriod(inv.periodStart, inv.periodEnd)}
        </span>
      ),
    },
    {
      key: 'billableMinutes',
      header: 'Billable Mins',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-medium text-[#18181B]">
          {inv.billableMinutes} min
        </span>
      ),
    },
    {
      key: 'totalAmountInr',
      header: 'Total Amount',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-semibold text-[#18181B]">
          ₹{inv.totalAmountInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'amountPaidInr',
      header: 'Paid',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-medium text-[#16A34A]">
          ₹{inv.amountPaidInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'outstandingBalanceInr',
      header: 'Balance Due',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-semibold text-[#EA580C]">
          ₹{inv.outstandingBalanceInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (inv) => (
        <Badge
          variant={
            inv.status === 'PAID'
              ? 'success'
              : inv.status === 'OVERDUE'
                ? 'error'
                : inv.status === 'PARTIALLY_PAID'
                  ? 'info'
                  : 'warning'
          }
          dot
        >
          {inv.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      align: 'right',
      render: (inv) => (
        <span className="text-xs text-[#71717A] whitespace-nowrap">
          {formatEventDate(inv.dueDate)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (inv) => (
        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setViewInvoice(inv)}
            aria-label={`View details for ${inv.invoiceNumber}`}
            leftIcon={<Eye className="h-3.5 w-3.5" />}
          >
            View
          </Button>
          {inv.status !== 'PAID' ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setSelectedInvoice(inv)}
              leftIcon={<CreditCard className="h-3.5 w-3.5" />}
            >
              Mark Paid
            </Button>
          ) : (
            <Badge variant="success">Settled</Badge>
          )}
        </div>
      ),
    },
  ];

  const modeTabs: TabItem[] = [
    { id: 'USAGE', label: 'From Unbilled Call Usage' },
    { id: 'CUSTOM', label: 'Custom Platform Charge' },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <PageHeader
        title="Platform Billing & Invoices"
        subtitle="Canonical multi-tenant accounts receivable, verified GST tax invoices, and live payment settlements."
        badge={
          <Badge variant="success" dot>
            Database Connected
          </Badge>
        }
        actions={
          <>
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateInvoiceModal}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Generate Platform Invoice
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={loadBilling}
              loading={refreshing}
              leftIcon={!refreshing ? <RefreshCw className="h-3.5 w-3.5 text-[#EA580C]" /> : undefined}
            >
              Refresh
            </Button>
          </>
        }
      />

      {notification && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-center justify-between ${
            notification.type === 'success'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          <span>{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-current opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#B91C1C] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Total Invoiced
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono text-[#18181B]">
            ₹{data?.summary.totalBilledInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">
            {data?.summary.invoicesCount || 0} canonical invoice
            {data?.summary.invoicesCount === 1 ? '' : 's'} issued
          </p>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Total Collected
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono text-[#16A34A]">
            ₹
            {data?.summary.totalCollectedInr.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
            }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">Verified bank payments &amp; UTRs</p>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Outstanding Balance
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] flex items-center justify-center">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono text-[#EA580C]">
            ₹
            {data?.summary.totalOutstandingInr.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
            }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">Unsettled receivables pending</p>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Net Unbilled Usage
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono text-[#2563EB]">
            ₹
            {data?.summary.unbilledUsageInr.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
            }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">Uninvoiced call minutes in flight</p>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <div className="flex-1">
          <Input
            type="text"
            placeholder="Search by invoice number or organization name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadBilling()}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>

        <div className="w-full md:w-56">
          <Select
            value={organizationFilter}
            onChange={(e) => handleOrgFilterChange(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Organizations' },
              ...orgOptions.map((o) => ({ value: o.id, label: o.name })),
            ]}
          />
        </div>

        <div className="w-full md:w-44">
          <Select
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'ISSUED', label: 'Issued / Unpaid' },
              { value: 'PAID', label: 'Paid' },
              { value: 'OVERDUE', label: 'Overdue' },
              { value: 'PARTIALLY_PAID', label: 'Partially Paid' },
            ]}
          />
        </div>

        <div className="w-full md:w-48">
          <Select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(':');
              setSortBy(field);
              setSortOrder(order as 'ASC' | 'DESC');
              setPage(1);
            }}
            options={[
              { value: 'issue_date:DESC', label: 'Issue Date (Newest)' },
              { value: 'issue_date:ASC', label: 'Issue Date (Oldest)' },
              { value: 'due_date:ASC', label: 'Due Date (Earliest)' },
              { value: 'total_amount_inr:DESC', label: 'Amount (Highest)' },
              { value: 'total_amount_inr:ASC', label: 'Amount (Lowest)' },
              { value: 'billable_minutes:DESC', label: 'Billable Mins (Highest)' },
            ]}
          />
        </div>
      </div>

      {/* Invoices DataTable */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#18181B] flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#EA580C]" />
              Tenant Invoices &amp; Receivables Ledger
            </h3>
            <p className="text-xs text-[#71717A]">
              Live transactional records with audit verification
            </p>
          </div>
          <Badge variant="success" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
            Financial Audit Protected
          </Badge>
        </div>

        <DataTable
          columns={columns}
          data={data?.invoices || []}
          rowKey={(inv) => inv.id}
          loading={refreshing && !data}
          pagination={
            data
              ? {
                  page,
                  pageSize: limit,
                  total: data.total,
                  onPageChange: setPage,
                }
              : undefined
          }
          emptyState={
            <EmptyState
              icon={<Receipt className="w-5 h-5" />}
              title="No Invoices Found"
              description={
                search || statusFilter !== 'ALL' || organizationFilter !== 'ALL'
                  ? 'No invoices match your current search and filter criteria.'
                  : 'No platform invoices have been generated yet.'
              }
            />
          }
        />
      </div>

      {/* MARK PAID MODAL */}
      <Modal
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        size="sm"
        title={
          <span className="inline-flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#16A34A]" />
            Confirm Payment Settlement
          </span>
        }
      >
        {selectedInvoice && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2">
              <div className="flex justify-between py-1.5 border-b border-[#E4E4E7]">
                <span className="text-[#71717A]">Invoice</span>
                <span className="font-mono font-semibold text-[#18181B]">
                  {selectedInvoice.invoiceNumber}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#E4E4E7]">
                <span className="text-[#71717A]">Organization</span>
                <span className="font-semibold text-[#18181B]">
                  {selectedInvoice.organizationName}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#E4E4E7]">
                <span className="text-[#71717A]">Outstanding Due</span>
                <span className="font-mono font-bold text-[#16A34A] text-sm">
                  ₹
                  {selectedInvoice.outstandingBalanceInr.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            <FormField
              label="Payment Reference / UTR Number"
              required
              hint="Settles this invoice in both the Super Admin console and the Organization Portal."
            >
              <Input
                type="text"
                required
                placeholder="e.g. UTR1948204928, NEFT-8392, IMPS-9482"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                className="font-mono"
              />
            </FormField>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E4E7]">
              <Button variant="outline" size="sm" onClick={() => setSelectedInvoice(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={submitting}
                onClick={handleMarkPaid}
              >
                {submitting ? 'Settling...' : 'Confirm Paid'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* VIEW INVOICE DETAILS MODAL */}
      <Modal
        open={Boolean(viewInvoice)}
        onClose={() => setViewInvoice(null)}
        size="lg"
        title={
          viewInvoice ? (
            <span className="inline-flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#EA580C]" />
              Invoice Details: {viewInvoice.invoiceNumber}
            </span>
          ) : undefined
        }
        description={
          viewInvoice
            ? `Issued to ${viewInvoice.organizationName} (${viewInvoice.organizationSlug})`
            : undefined
        }
        footer={
          <Button variant="outline" size="sm" onClick={() => setViewInvoice(null)}>
            Close
          </Button>
        }
      >
        {viewInvoice && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4 border-b border-[#E4E4E7]">
              <div>
                <span className="text-[#71717A] block text-[11px]">Status</span>
                <div className="mt-1">
                  <Badge variant={viewInvoice.status === 'PAID' ? 'success' : 'warning'} dot>
                    {viewInvoice.status}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-[#71717A] block text-[11px]">Billing Period</span>
                <span className="font-semibold text-[#18181B] block mt-1">
                  {formatPeriod(viewInvoice.periodStart, viewInvoice.periodEnd)}
                </span>
              </div>
              <div>
                <span className="text-[#71717A] block text-[11px]">Issue Date</span>
                <span className="font-semibold text-[#18181B] block mt-1">
                  {formatEventDate(viewInvoice.issueDate)}
                </span>
              </div>
              <div>
                <span className="text-[#71717A] block text-[11px]">Due Date</span>
                <span className="font-semibold text-[#18181B] block mt-1">
                  {formatEventDate(viewInvoice.dueDate)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 border border-[#E4E4E7] bg-[#F4F4F5] rounded-xl">
              <div>
                <span className="text-[#71717A] block text-[11px]">Total Connected Calls</span>
                <span className="font-bold text-[#18181B] text-sm">
                  {viewInvoice.totalCalls} calls
                </span>
              </div>
              <div>
                <span className="text-[#71717A] block text-[11px]">
                  Billable Telephony Duration
                </span>
                <span className="font-bold text-[#18181B] text-sm">
                  {viewInvoice.billableMinutes} minutes
                </span>
              </div>
              <div>
                <span className="text-[#71717A] block text-[11px]">Payment Reference</span>
                <span className="font-mono text-[#18181B] text-xs font-semibold">
                  {viewInvoice.paymentReference || 'None recorded'}
                </span>
              </div>
            </div>

            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A] mb-2">
                Itemized Charges
              </h4>
              <div className="border border-[#E4E4E7] rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFAFA] text-[#71717A] border-b border-[#E4E4E7] text-[10px] font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 text-right">Units / Mins</th>
                      <th className="py-2.5 px-3 text-right">Rate</th>
                      <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7] bg-white">
                    {viewInvoice.itemizedCharges && viewInvoice.itemizedCharges.length > 0 ? (
                      viewInvoice.itemizedCharges.map((item, idx) => (
                        <tr key={idx} className="hover:bg-[#FAFAFA]">
                          <td className="py-2.5 px-3 font-medium text-[#18181B]">
                            {item.description ||
                              (item.callId
                                ? `Call to ${item.recipientPhone || 'Recipient'}`
                                : 'Telephony Usage')}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#71717A] font-mono">
                            {item.units ||
                              (item.billableMinutes
                                ? `${item.billableMinutes} min`
                                : item.quantity || '—')}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#71717A] font-mono">
                            {item.rateInr
                              ? `₹${item.rateInr.toFixed(2)}/min`
                              : item.rate
                                ? `₹${item.rate.toFixed(2)}`
                                : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#18181B]">
                            ₹
                            {(item.amountInr !== undefined
                              ? item.amountInr
                              : item.amount || 0
                            ).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="py-2.5 px-3 font-medium text-[#18181B]">
                          Voice AI Telephony Usage
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#71717A] font-mono">
                          {viewInvoice.billableMinutes} min
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#71717A] font-mono">
                          ₹
                          {(viewInvoice.billableMinutes > 0
                            ? viewInvoice.subtotalInr / viewInvoice.billableMinutes
                            : 5.0
                          ).toFixed(2)}
                          /min
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#18181B]">
                          ₹
                          {viewInvoice.subtotalInr.toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4E4E7] space-y-1.5 text-xs">
              <div className="flex justify-between text-[#71717A]">
                <span>Pre-Tax Subtotal</span>
                <span className="font-mono font-semibold text-[#18181B]">
                  ₹{viewInvoice.subtotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-[#71717A]">
                <span>GST Tax (CGST 9% + SGST 9% = 18%)</span>
                <span className="font-mono font-semibold text-[#18181B]">
                  ₹{viewInvoice.taxInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between font-bold text-sm text-[#18181B] pt-1.5 border-t border-[#E4E4E7]">
                <span>Total Invoice Amount</span>
                <span className="font-mono">
                  ₹
                  {viewInvoice.totalAmountInr.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between text-[#16A34A] font-semibold">
                <span>Amount Paid / Settled</span>
                <span className="font-mono">
                  ₹{viewInvoice.amountPaidInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between font-bold text-[#EA580C] text-sm">
                <span>Remaining Balance Due</span>
                <span className="font-mono">
                  ₹
                  {viewInvoice.outstandingBalanceInr.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* GENERATE PLATFORM INVOICE MODAL */}
      <Modal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        size="md"
        title="Generate Platform Invoice"
        description="Persists an official invoice with GST breakdown, updating ledger & organization views."
      >
        <div className="space-y-4">
          <Tabs
            variant="pills"
            items={modeTabs}
            value={invoiceMode}
            onChange={setInvoiceMode}
            ariaLabel="Invoice Generation Mode"
          />

          <form onSubmit={handleCreateInvoice} className="space-y-4 text-xs">
            <FormField label="Target Organization" required>
              <Select
                required
                value={createForm.organizationId}
                onChange={(e) => {
                  const orgId = e.target.value;
                  setCreateForm({ ...createForm, organizationId: orgId });
                  fetchUnbilledForOrg(orgId);
                }}
                placeholder="Select an organization..."
                options={orgOptions.map((o) => ({
                  value: o.id,
                  label: `${o.name} (${o.id})`,
                }))}
              />
            </FormField>

            {loadingPreview ? (
              <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center gap-2 text-[#71717A]">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#EA580C]" />
                <span>Checking database for unbilled call records &amp; support fees...</span>
              </div>
            ) : unbilledPreview ? (
              <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-2">
                <div className="flex items-center justify-between font-semibold gap-2">
                  <span className="text-[#18181B] flex items-center gap-1.5">
                    <PhoneCall className="h-3.5 w-3.5 text-[#EA580C]" />
                    Unbilled Call Telephony
                  </span>
                  <span className="font-mono font-bold text-[#EA580C]">
                    {unbilledPreview.unbilledCallsCount} unbilled call
                    {unbilledPreview.unbilledCallsCount === 1 ? '' : 's'} (
                    {unbilledPreview.billableMinutes} min @ ₹5.00/min)
                  </span>
                </div>
                {(unbilledPreview.supportChargesInr || 0) > 0 && (
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E4E4E7]">
                    <span className="text-[#71717A]">
                      Support Charge ({unbilledPreview.organization.supportCategory || 'Custom'})
                    </span>
                    <span className="font-mono font-semibold text-[#18181B]">
                      ₹{(unbilledPreview.supportChargesInr || 0).toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-[#E4E4E7] text-[11px] text-[#71717A]">
                  <div>
                    <span>Pre-Tax Subtotal</span>
                    <p className="font-mono font-bold text-[#18181B]">
                      ₹{unbilledPreview.subtotalInr.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <span>GST 18%</span>
                    <p className="font-mono font-bold text-[#18181B]">
                      ₹{unbilledPreview.estimatedTaxInr.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <span>Total Invoice</span>
                    <p className="font-mono font-bold text-[#16A34A]">
                      ₹{unbilledPreview.estimatedTotalInr.toFixed(2)}
                    </p>
                  </div>
                </div>
                {unbilledPreview.unbilledCallsCount === 0 &&
                  (unbilledPreview.supportChargesInr || 0) === 0 && (
                    <p className="text-[11px] text-[#B45309] font-medium">
                      Notice: Zero unbilled calls or support fees found. Switch to &quot;Custom
                      Platform Charge&quot; to issue a custom invoice.
                    </p>
                  )}
              </div>
            ) : null}

            {invoiceMode === 'CUSTOM' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Subtotal Amount (₹ Excl. Tax)" required>
                    <Input
                      type="number"
                      step="0.01"
                      required
                      placeholder="e.g. 5000.00"
                      value={createForm.subtotalInr}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, subtotalInr: e.target.value })
                      }
                      className="font-mono"
                    />
                  </FormField>
                  <FormField label="Custom Invoice Number">
                    <Input
                      type="text"
                      placeholder="Auto-generated if empty"
                      value={createForm.invoiceNumber}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, invoiceNumber: e.target.value })
                      }
                      className="font-mono"
                    />
                  </FormField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Billing Period Start" required>
                    <Input
                      type="date"
                      required
                      value={createForm.periodStart}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, periodStart: e.target.value })
                      }
                    />
                  </FormField>
                  <FormField label="Billing Period End" required>
                    <Input
                      type="date"
                      required
                      value={createForm.periodEnd}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, periodEnd: e.target.value })
                      }
                    />
                  </FormField>
                </div>

                <FormField label="Item Description">
                  <Input
                    type="text"
                    placeholder="e.g. Enterprise Voice AI Telephony & Platform Retainer"
                    value={createForm.description}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, description: e.target.value })
                    }
                  />
                </FormField>
              </>
            )}

            <FormField label="Payment Due Date" required>
              <Input
                type="date"
                required
                value={createForm.dueDate}
                onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
              />
            </FormField>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E4E7]">
              <Button variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={submitting}
                disabled={
                  submitting ||
                  (invoiceMode === 'USAGE' &&
                    (!unbilledPreview ||
                      (unbilledPreview.unbilledCallsCount === 0 &&
                        (unbilledPreview.supportChargesInr || 0) === 0)))
                }
              >
                {submitting
                  ? 'Processing...'
                  : invoiceMode === 'USAGE'
                    ? 'Generate from Unbilled Usage'
                    : 'Issue Custom Invoice'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
