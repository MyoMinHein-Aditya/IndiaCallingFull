'use client';

import React, { useEffect, useState } from 'react';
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
  Receipt
} from 'lucide-react';

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  totalCalls: number;
  billableMinutes: number;
  subtotalInr: number;
  taxInr: number;
  totalAmountInr: number;
  amountPaidInr: number;
  outstandingBalanceInr: number;
  status: string;
  issueDate: string;
  dueDate: string;
  paidAt?: string;
}

interface OrganizationRateSummary {
  id: string;
  name: string;
  slug: string;
  industry: string;
  ratePerMin: number;
  billableMinutes: number;
  subtotalInr: number;
  taxInr: number;
  totalOutstandingInr: number;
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

export default function SuperAdminBillingPage() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [error, setError] = useState<string | null>(null);

  // Mark Paid Modal state
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceItem | null>(null);
  const [paymentRef, setPaymentRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Create Invoice Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [orgOptions, setOrgOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [createForm, setCreateForm] = useState({
    organizationId: '',
    invoiceNumber: '',
    subtotalInr: '',
    periodStart: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    periodEnd: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    description: 'Enterprise AI Telephony Usage',
  });

  async function openCreateInvoiceModal() {
    setShowCreateModal(true);
    try {
      const res = await fetch('/api/super-admin/organizations?limit=100');
      if (res.ok) {
        const d = await res.json();
        setOrgOptions((d.organizations || []).map((o: any) => ({ id: o.id, name: o.name })));
        if (!createForm.organizationId && d.organizations?.[0]) {
          setCreateForm(prev => ({ ...prev, organizationId: d.organizations[0].id }));
        }
      }
    } catch {
      // ignore
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!createForm.organizationId || !createForm.subtotalInr) {
      setNotification({ type: 'error', message: 'Organization and subtotal amount are required.' });
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/super-admin/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE_INVOICE',
          organizationId: createForm.organizationId,
          invoiceNumber: createForm.invoiceNumber.trim() || undefined,
          subtotalInr: parseFloat(createForm.subtotalInr),
          periodStart: createForm.periodStart,
          periodEnd: createForm.periodEnd,
          dueDate: createForm.dueDate,
          itemizedCharges: [
            { description: createForm.description || 'Voice AI Telephony Usage', amount: parseFloat(createForm.subtotalInr) }
          ],
        }),
      });

      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to create platform invoice');

      setNotification({ type: 'success', message: `Invoice ${d.invoice.invoice_number} created successfully!` });
      setShowCreateModal(false);
      setCreateForm(prev => ({ ...prev, subtotalInr: '', invoiceNumber: '' }));
      loadBilling();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function loadBilling() {
    try {
      setRefreshing(true);
      setError(null);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await fetch(`/api/super-admin/billing?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load billing overview');
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Error fetching billing overview');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadBilling();
  }, [statusFilter]);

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

      setNotification({ type: 'success', message: `Invoice ${selectedInvoice.invoiceNumber} marked as PAID.` });
      setSelectedInvoice(null);
      setPaymentRef('');
      loadBilling();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
          <p className="text-xs text-[#78716C]">Loading Billing & Invoices Overview...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-[#292524]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E7E0D5] pb-5">
        <div>
          <h2 className="text-xl font-bold text-[#292524] tracking-tight flex items-center gap-2">
            Platform Billing & Invoices
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Receivables
            </span>
          </h2>
          <p className="text-xs text-[#78716C] mt-1">
            Centrally oversee multi-tenant accounts receivable, per-organization rates, ledger settlements, and invoice collection.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            onClick={openCreateInvoiceModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-4 py-2 text-xs font-bold text-white shadow-md shadow-[#FF6A00]/20 transition-all"
          >
            <Plus className="h-3.5 w-3.5" />
            Generate Platform Invoice
          </button>
          <button
            onClick={loadBilling}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#F7F5F0] px-3.5 py-2 text-xs font-semibold text-[#292524] border border-[#E7E0D5] shadow-xs transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#FF6A00] ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Invoices
          </button>
        </div>
      </div>

      {notification && (
        <div className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
          notification.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="text-stone-400 hover:text-stone-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#78716C]">
            <span className="text-xs font-bold uppercase tracking-wider">Total Invoiced</span>
            <div className="w-8 h-8 rounded-lg bg-[#FFF1E6] flex items-center justify-center text-[#FF6A00]">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#292524]">
            ₹{data?.summary.totalBilledInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">{data?.summary.invoicesCount || 0} invoices issued</p>
        </div>

        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#78716C]">
            <span className="text-xs font-bold uppercase tracking-wider">Total Collected</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-emerald-700">
            ₹{data?.summary.totalCollectedInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Settled and confirmed</p>
        </div>

        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#78716C]">
            <span className="text-xs font-bold uppercase tracking-wider">Outstanding Balance</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#FF6A00]">
            ₹{data?.summary.totalOutstandingInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Unsettled receivables</p>
        </div>

        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#78716C]">
            <span className="text-xs font-bold uppercase tracking-wider">Net Unbilled Usage</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center text-sky-600">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-sky-700">
            ₹{data?.summary.unbilledUsageInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Real-time call usage in flight</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#78716C]" />
          <input
            type="text"
            placeholder="Search invoice number or organization name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadBilling()}
            className="w-full rounded-xl border border-[#E7E0D5] bg-white pl-10 pr-4 py-2 text-xs text-[#292524] placeholder-stone-400 focus:border-[#FF6A00] focus:outline-none transition-colors"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E7E0D5] bg-white px-4 py-2 text-xs text-[#292524] focus:border-[#FF6A00] focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="ISSUED">Issued / Unpaid</option>
          <option value="PAID">Paid</option>
          <option value="OVERDUE">Overdue</option>
          <option value="PARTIALLY_PAID">Partially Paid</option>
        </select>
      </div>

      {/* Invoices Table */}
      <div className="rounded-2xl border border-[#E7E0D5] bg-white overflow-hidden shadow-sm">
        <div className="p-5 border-b border-[#E7E0D5] bg-[#F7F5F0] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#292524]">Tenant Invoices & Receivables Ledger</h3>
            <p className="text-xs text-[#78716C] mt-0.5">Platform billing and settlement records across all client organizations</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full font-semibold">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Financial Audit Protected
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F5F0] text-[#78716C] uppercase font-bold border-b border-[#E7E0D5] text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4 text-right">Billable Mins</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Due Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E0D5] text-[#292524]">
              {data?.invoices && data.invoices.length > 0 ? (
                data.invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#FAF7F2] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#292524]">{inv.invoiceNumber}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#FF6A00] shrink-0" />
                        <div>
                          <p className="font-bold text-[#292524]">{inv.organizationName}</p>
                          <p className="text-[10px] text-[#78716C] font-mono">{inv.organizationSlug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-[#292524]">{inv.billableMinutes} min</td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#292524]">
                      ₹{inv.totalAmountInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#FF6A00]">
                      ₹{inv.outstandingBalanceInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        inv.status === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : inv.status === 'OVERDUE'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right text-[#78716C]">
                      {new Date(inv.dueDate).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {inv.status !== 'PAID' ? (
                        <button
                          onClick={() => setSelectedInvoice(inv)}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors shadow-xs"
                        >
                          <CreditCard className="h-3 w-3" />
                          Mark Paid
                        </button>
                      ) : (
                        <span className="text-xs text-[#78716C] font-medium">Settled</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#78716C]">
                    No invoices found matching criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mark Paid Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E0D5] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#E7E0D5]">
              <h3 className="text-base font-bold text-[#292524] flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                Confirm Payment Settlement
              </h3>
              <button onClick={() => setSelectedInvoice(null)} className="text-stone-400 hover:text-stone-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-[#E7E0D5]">
                <span className="text-[#78716C]">Invoice:</span>
                <span className="font-mono font-bold text-[#292524]">{selectedInvoice.invoiceNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#E7E0D5]">
                <span className="text-[#78716C]">Organization:</span>
                <span className="font-semibold text-[#292524]">{selectedInvoice.organizationName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#E7E0D5]">
                <span className="text-[#78716C]">Amount Due:</span>
                <span className="font-bold text-emerald-700">
                  ₹{selectedInvoice.outstandingBalanceInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="pt-2">
                <label className="block text-[#292524] font-semibold mb-1.5">Payment Reference / UTR Number</label>
                <input
                  type="text"
                  placeholder="e.g. UTR1948204928 or NEFT/IMPS reference"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2 text-[#292524] placeholder-stone-400 focus:border-[#FF6A00] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#E7E0D5]">
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#57534E] hover:bg-stone-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMarkPaid}
                disabled={submitting}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 shadow-xs"
              >
                {submitting ? 'Confirming...' : 'Confirm Paid'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GENERATE PLATFORM INVOICE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#E7E0D5] bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[#292524] mb-1">Generate Official Platform Invoice</h3>
            <p className="text-xs text-[#78716C] mb-4">
              Issues an official platform invoice for a client organization with GST breakdown and ledger synchronization.
            </p>

            <form onSubmit={handleCreateInvoice} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[#292524] font-semibold mb-1">Target Organization *</label>
                <select
                  required
                  value={createForm.organizationId}
                  onChange={(e) => setCreateForm({ ...createForm, organizationId: e.target.value })}
                  className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2.5 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
                >
                  <option value="" disabled>Select an organization...</option>
                  {orgOptions.map(o => (
                    <option key={o.id} value={o.id}>{o.name} ({o.id})</option>
                  ))}
                </select>
              </div>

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
                    className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#292524] font-semibold mb-1">Custom Invoice Number</label>
                  <input
                    type="text"
                    placeholder="Auto-generated if empty"
                    value={createForm.invoiceNumber}
                    onChange={(e) => setCreateForm({ ...createForm, invoiceNumber: e.target.value })}
                    className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:outline-none font-mono"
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
                    className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[#292524] font-semibold mb-1">Billing Period End *</label>
                  <input
                    type="date"
                    required
                    value={createForm.periodEnd}
                    onChange={(e) => setCreateForm({ ...createForm, periodEnd: e.target.value })}
                    className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#292524] font-semibold mb-1">Payment Due Date *</label>
                <input
                  type="date"
                  required
                  value={createForm.dueDate}
                  onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
                  className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[#292524] font-semibold mb-1">Item Description</label>
                <input
                  type="text"
                  placeholder="e.g. Enterprise Voice AI Telephony & Campaign Minutes"
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E7E0D5]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] px-4 py-2 text-[#57534E] hover:bg-stone-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-4 py-2 font-bold text-white transition-colors shadow-md shadow-[#FF6A00]/20 disabled:opacity-50"
                >
                  {submitting ? 'Generating...' : 'Issue Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
