'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  ArrowLeft,
  RotateCw,
  Download,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Receipt,
  CreditCard,
  X,
  ExternalLink,
  DollarSign,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

interface PaymentHistoryItem {
  id: string;
  amountInr: number;
  paymentMethod: string;
  paymentReference: string;
  notes?: string;
  createdAt: string;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  billingCycle: string;
  periodStart: string;
  periodEnd: string;
  totalCalls: number;
  connectedCalls: number;
  billableMinutes: number;
  subtotalInr: number;
  taxRatePercent: number;
  taxInr: number;
  taxBreakdown: Array<{ taxType: string; ratePercent: number; amountInr: number }>;
  totalAmountInr: number;
  amountPaidInr: number;
  outstandingBalanceInr: number;
  status: string;
  issueDate: string;
  dueDate: string;
  gracePeriodEnd?: string;
  paidAt?: string;
  paymentReference?: string;
  itemizedCharges: Array<{
    description?: string;
    units?: string;
    amountInr: number;
    recipientPhone?: string;
    callId?: string;
    durationSeconds?: number;
    billableMinutes?: number;
    status?: string;
    rateInr?: number;
    executionId?: string;
  }>;
  payments?: PaymentHistoryItem[];
}

export default function InvoicesPage() {
  const { organization } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payMethod, setPayMethod] = useState<string>('NEFT');
  const [payRef, setPayRef] = useState<string>('');
  const [paying, setPaying] = useState(false);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/billing/invoices');
      if (!res.ok) throw new Error('Failed to load invoices');
      const data = await res.json();
      setInvoices(data.invoices || []);
    } catch (err: any) {
      setError(err.message || 'Error loading invoices');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const openInvoiceDetails = async (inv: Invoice) => {
    setSelectedInvoice(inv);
    // Fetch single invoice to load full payment history
    try {
      const res = await fetch(`/api/billing/invoices?id=${inv.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.invoice) {
          setSelectedInvoice(data.invoice);
        }
      }
    } catch {
      // Retain already selected invoice
    }
  };

  const openPaymentModal = (inv: Invoice) => {
    setSelectedInvoice(inv);
    setPayAmount(inv.outstandingBalanceInr.toFixed(2));
    setPayRef(`NEFT-${Date.now().toString().slice(-8)}`);
    setShowPayModal(true);
  };

  const handlePayInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    try {
      setPaying(true);
      setPaySuccess(null);
      const amountNum = parseFloat(payAmount);
      if (isNaN(amountNum) || amountNum <= 0) {
        throw new Error('Please enter a valid positive payment amount');
      }

      const res = await fetch('/api/billing/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pay',
          invoiceId: selectedInvoice.id,
          amount: amountNum,
          paymentMethod: payMethod,
          paymentReference: payRef.trim() || `PAY-${Date.now()}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record payment');

      setPaySuccess(data.message || 'Payment recorded successfully.');
      setShowPayModal(false);
      setSelectedInvoice(null);
      fetchInvoices();
    } catch (err: any) {
      setError(err.message || 'Error recording payment');
    } finally {
      setPaying(false);
    }
  };

  const filteredInvoices = invoices.filter((inv) => {
    if (statusFilter === 'ALL') return true;
    return inv.status === statusFilter;
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-neutral-500">
        <Link href="/dashboard/billing" className="hover:text-neutral-900 flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Postpaid Usage & Billing
        </Link>
        <span>/</span>
        <span className="text-zinc-200">Tax Invoices & GST Receipts</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-brand" />
            Tax Invoices & GST Receipts
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Official GST-compliant tax invoices. Supports full and partial payment recording.
          </p>
        </div>

        <button
          onClick={fetchInvoices}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-[#F4F5F7] text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 text-xs font-medium transition-colors"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {paySuccess && (
        <div className="p-4 rounded-xl border bg-emerald-500/10 border-emerald-500/30 text-emerald-300 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {paySuccess}
          </span>
          <button onClick={() => setPaySuccess(null)} className="text-xs underline hover:no-underline ml-4">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl border bg-rose-500/10 border-rose-500/30 text-rose-300 text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button onClick={() => setError(null)} className="text-xs underline hover:no-underline ml-4">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2">
        {['ALL', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'].map((status) => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              statusFilter === status
                ? 'bg-neutral-100 text-neutral-900'
                : 'text-neutral-500 hover:text-zinc-200 hover:bg-[#F4F5F7]'
            }`}
          >
            {status.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Invoices List Table */}
      <div className="rounded-xl border border-[#E5E7EB] bg-[#F4F5F7]/50 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F4F5F7]/90 text-neutral-500 border-b border-[#E5E7EB] font-medium">
              <tr>
                <th className="py-3.5 px-4">Invoice #</th>
                <th className="py-3.5 px-4">Billing Period</th>
                <th className="py-3.5 px-4">Usage (Calls/Mins)</th>
                <th className="py-3.5 px-4">Subtotal</th>
                <th className="py-3.5 px-4">GST</th>
                <th className="py-3.5 px-4">Total Amount</th>
                <th className="py-3.5 px-4">Paid</th>
                <th className="py-3.5 px-4">Outstanding</th>
                <th className="py-3.5 px-4">Due Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50 text-neutral-700">
              {loading && invoices.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-neutral-400">
                    Loading invoices...
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-neutral-400">
                    No invoices match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-neutral-100/30 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-neutral-900 whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">
                      {new Date(inv.periodStart).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} –{' '}
                      {new Date(inv.periodEnd).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                    </td>
                    <td className="py-3.5 px-4 text-neutral-700">
                      {inv.connectedCalls} calls ({inv.billableMinutes} mins)
                    </td>
                    <td className="py-3.5 px-4">₹{inv.subtotalInr.toFixed(2)}</td>
                    <td className="py-3.5 px-4 text-neutral-500">₹{inv.taxInr.toFixed(2)}</td>
                    <td className="py-3.5 px-4 font-bold text-neutral-900 whitespace-nowrap">
                      ₹{inv.totalAmountInr.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-emerald-400 whitespace-nowrap">
                      ₹{inv.amountPaidInr.toFixed(2)}
                    </td>
                    <td className={`py-3.5 px-4 font-bold whitespace-nowrap ${inv.outstandingBalanceInr > 0 ? 'text-amber-400' : 'text-neutral-500'}`}>
                      ₹{inv.outstandingBalanceInr.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">
                      {new Date(inv.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : inv.status === 'PARTIALLY_PAID'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : inv.status === 'OVERDUE'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => openInvoiceDetails(inv)}
                        className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-neutral-700 hover:text-neutral-900 text-xs font-semibold shadow-2xs transition-all"
                      >
                        View
                      </button>
                      <a
                        href={`/api/billing/invoices/${inv.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-neutral-700 hover:text-neutral-900 text-xs font-semibold shadow-2xs transition-all"
                      >
                        <Download className="w-3.5 h-3.5 text-[#FF6A00]" />
                        PDF
                      </a>
                      {inv.outstandingBalanceInr > 0 && (
                        <button
                          onClick={() => openPaymentModal(inv)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-all"
                        >
                          Settle
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Detail Modal */}
      {selectedInvoice && !showPayModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F4F5F7]/50">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-brand" />
                <h3 className="font-bold text-base text-neutral-900">Tax Invoice: {selectedInvoice.invoiceNumber}</h3>
              </div>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="text-neutral-500 hover:text-neutral-900 p-1 rounded-lg hover:bg-neutral-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 text-xs text-neutral-700">
              {/* Header Details with Official IndiaCalling Logo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#E5E7EB]">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <IndiaCallingLogo size="sm" showBadge={false} />
                  </div>
                  <div className="font-bold text-neutral-900 text-sm">India Calling Technologies Pvt Ltd</div>
                  <div className="text-neutral-600 text-xs mt-0.5">Enterprise Autonomous Voice AI Platform</div>
                  <div className="text-neutral-500 text-xs">Bengaluru, Karnataka, India • PIN 560001</div>
                </div>
                <div className="sm:text-right">
                  <div className="font-semibold text-neutral-900">Billed To:</div>
                  <div className="text-neutral-900 font-bold text-sm mt-0.5">{organization?.displayName || organization?.name || 'Client Organization'}</div>
                  <div className="text-neutral-600 text-xs">Industry: {organization?.industry || 'Enterprise'}</div>
                  <div className="text-neutral-500 text-xs mt-1">
                    Billing Period: {new Date(selectedInvoice.periodStart).toLocaleDateString('en-IN')} – {new Date(selectedInvoice.periodEnd).toLocaleDateString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Status and Due Date */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
                <div>
                  <span className="text-neutral-500 block text-[10px] uppercase tracking-wider font-semibold">Status</span>
                  <span className={`font-bold text-xs inline-flex items-center gap-1 mt-0.5 ${
                    selectedInvoice.status === 'PAID'
                      ? 'text-emerald-700'
                      : selectedInvoice.status === 'PARTIALLY_PAID'
                      ? 'text-amber-700'
                      : selectedInvoice.status === 'OVERDUE'
                      ? 'text-rose-700'
                      : 'text-blue-700'
                  }`}>
                    {selectedInvoice.status}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[10px] uppercase tracking-wider font-semibold">Payment Due</span>
                  <span className="font-semibold text-neutral-900 text-xs mt-0.5 block">
                    {new Date(selectedInvoice.dueDate).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[10px] uppercase tracking-wider font-semibold">Amount Settled</span>
                  <span className="font-bold text-emerald-700 text-xs mt-0.5 block">
                    ₹{selectedInvoice.amountPaidInr.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[10px] uppercase tracking-wider font-semibold">Outstanding</span>
                  <span className={`font-bold text-xs mt-0.5 block ${selectedInvoice.outstandingBalanceInr > 0 ? 'text-amber-700' : 'text-neutral-500'}`}>
                    ₹{selectedInvoice.outstandingBalanceInr.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Line Items */}
              <div>
                <table className="w-full text-left">
                  <thead className="border-b border-[#E5E7EB] text-neutral-600 text-xs pb-2 font-semibold">
                    <tr>
                      <th className="py-2.5">Description</th>
                      <th className="py-2.5 text-right">Units</th>
                      <th className="py-2.5 text-right">Amount (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {selectedInvoice.itemizedCharges.length > 0 ? (
                      selectedInvoice.itemizedCharges.map((item, idx) => {
                        const description =
                          item.description ||
                          (item.recipientPhone
                            ? `Voice Call to ${item.recipientPhone} (${item.durationSeconds || 0}s duration, ${item.billableMinutes || 1} min billed)`
                            : item.callId
                            ? `Voice Call Session (${item.durationSeconds || 0}s, ${item.billableMinutes || 1} min billed)`
                            : `Voice Telephony Execution Charge`);

                        const units =
                          item.units ||
                          (item.billableMinutes ? `${item.billableMinutes} min` : '1 call');

                        return (
                          <tr key={idx} className="hover:bg-[#F4F5F7]/50 transition-colors">
                            <td className="py-3">
                              <div className="font-medium text-neutral-900">{description}</div>
                              {item.recipientPhone && (
                                <div className="text-[10px] text-neutral-500 font-mono mt-0.5">
                                  Recipient: {item.recipientPhone} • {item.status || 'COMPLETED'}
                                </div>
                              )}
                            </td>
                            <td className="py-3 text-right text-neutral-600 font-medium">{units}</td>
                            <td className="py-3 text-right font-semibold text-neutral-900">
                              ₹{parseFloat(String(item.amountInr)).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td className="py-3">
                          <div className="font-medium text-neutral-900">Postpaid Telephony & Voice AI Execution</div>
                          <div className="text-neutral-500 text-[10px]">
                            {selectedInvoice.connectedCalls} connected calls across dispatches
                          </div>
                        </td>
                        <td className="py-3 text-right text-neutral-600 font-medium">{selectedInvoice.billableMinutes} mins</td>
                        <td className="py-3 text-right font-semibold text-neutral-900">
                          ₹{selectedInvoice.subtotalInr.toFixed(2)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Tax & Totals */}
              <div className="border-t border-[#E5E7EB] pt-4 space-y-2 max-w-xs ml-auto text-right text-xs">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal:</span>
                  <span className="font-medium text-neutral-900">₹{selectedInvoice.subtotalInr.toFixed(2)}</span>
                </div>
                {selectedInvoice.taxBreakdown && selectedInvoice.taxBreakdown.length > 0 ? (
                  selectedInvoice.taxBreakdown.map((tb, idx) => (
                    <div key={idx} className="flex justify-between text-neutral-600">
                      <span>{tb.taxType}:</span>
                      <span className="font-medium text-neutral-900">₹{tb.amountInr.toFixed(2)}</span>
                    </div>
                  ))
                ) : (
                  <div className="flex justify-between text-neutral-600">
                    <span>GST (18%):</span>
                    <span className="font-medium text-neutral-900">₹{selectedInvoice.taxInr.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-neutral-900 pt-2 border-t border-[#E5E7EB]">
                  <span>Total Amount Due:</span>
                  <span>₹{selectedInvoice.totalAmountInr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs text-emerald-700 font-semibold">
                  <span>Amount Paid:</span>
                  <span>₹{selectedInvoice.amountPaidInr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-amber-700">
                  <span>Remaining Outstanding:</span>
                  <span>₹{selectedInvoice.outstandingBalanceInr.toFixed(2)}</span>
                </div>
              </div>

              {/* Payment Receipts History */}
              {selectedInvoice.payments && selectedInvoice.payments.length > 0 && (
                <div className="border-t border-[#E5E7EB] pt-4">
                  <h4 className="text-xs font-bold text-neutral-900 mb-2">Recorded Payment Receipts</h4>
                  <div className="rounded-xl border border-[#E5E7EB] overflow-hidden bg-white shadow-2xs">
                    <table className="w-full text-[11px] text-left">
                      <thead className="bg-[#F4F5F7] text-neutral-600 font-semibold border-b border-[#E5E7EB]">
                        <tr>
                          <th className="p-2.5">Date</th>
                          <th className="p-2.5">Method</th>
                          <th className="p-2.5">Reference</th>
                          <th className="p-2.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {selectedInvoice.payments.map((p) => (
                          <tr key={p.id} className="hover:bg-[#F4F5F7]/40">
                            <td className="p-2.5 text-neutral-600">{new Date(p.createdAt).toLocaleDateString('en-IN')}</td>
                            <td className="p-2.5 font-medium text-neutral-800">{p.paymentMethod}</td>
                            <td className="p-2.5 font-mono text-neutral-600">{p.paymentReference}</td>
                            <td className="p-2.5 text-right font-bold text-emerald-700">₹{p.amountInr.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-[#E5E7EB] bg-[#F4F5F7]/80 flex items-center justify-between">
              <a
                href={`/api/billing/invoices/${selectedInvoice.id}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-xs font-semibold text-neutral-800 shadow-2xs transition-all flex items-center gap-2"
              >
                <Download className="w-3.5 h-3.5 text-[#FF6A00]" />
                Download PDF
              </a>

              {selectedInvoice.outstandingBalanceInr > 0 && (
                <button
                  onClick={() => openPaymentModal(selectedInvoice)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-2xs transition-all flex items-center gap-1.5"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Settle Invoice (₹{selectedInvoice.outstandingBalanceInr.toFixed(2)})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {showPayModal && selectedInvoice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F4F5F7]/50">
              <h3 className="font-bold text-base text-neutral-900 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-400" />
                Record Invoice Payment
              </h3>
              <button
                onClick={() => setShowPayModal(false)}
                className="text-neutral-500 hover:text-neutral-900 p-1 rounded-lg hover:bg-neutral-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePayInvoice} className="p-6 space-y-4 text-xs">
              <div>
                <label className="text-neutral-500 block mb-1">Invoice Number</label>
                <input
                  type="text"
                  disabled
                  value={selectedInvoice.invoiceNumber}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-900 font-mono"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-neutral-700 font-medium">Payment Amount (INR)</label>
                  <span className="text-[11px] text-neutral-500">
                    Outstanding: ₹{selectedInvoice.outstandingBalanceInr.toFixed(2)}
                  </span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={selectedInvoice.outstandingBalanceInr}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4F5F7] border border-zinc-700 text-neutral-900 font-bold text-sm focus:border-emerald-500 focus:outline-none"
                />
                <p className="text-[10px] text-neutral-500 mt-1">
                  Enter full or partial payment amount. Server validates and updates remaining balance.
                </p>
              </div>

              <div>
                <label className="text-neutral-700 block mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-900 focus:outline-none"
                >
                  <option value="NEFT">NEFT / RTGS Bank Transfer</option>
                  <option value="UPI">UPI AutoPay / QR</option>
                  <option value="CARD">Corporate Debit / Credit Card</option>
                  <option value="NETBANKING">Net Banking</option>
                </select>
              </div>

              <div>
                <label className="text-neutral-700 block mb-1">Payment Reference / UTR Number</label>
                <input
                  type="text"
                  required
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="e.g. UTR / Transaction ID"
                  className="w-full px-3 py-2 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-900 font-mono focus:border-brand focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="px-4 py-2 rounded-lg bg-neutral-100 hover:bg-zinc-700 text-neutral-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paying}
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-neutral-900 font-semibold flex items-center gap-2"
                >
                  {paying ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
