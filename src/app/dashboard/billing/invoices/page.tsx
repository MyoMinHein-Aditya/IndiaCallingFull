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
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';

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
  taxInr: number;
  totalAmountInr: number;
  status: string;
  issueDate: string;
  dueDate: string;
  paidAt?: string;
  paymentReference?: string;
}

export default function InvoicesPage() {
  const { organization } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [paying, setPaying] = useState(false);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);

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

  const handlePayInvoice = async (invoiceId: string) => {
    try {
      setPaying(true);
      setPaySuccess(null);
      const res = await fetch('/api/billing/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pay',
          invoiceId,
          paymentReference: `NEFT-${Date.now().toString().slice(-8)}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to settle invoice');

      setPaySuccess(`Invoice settled successfully. Calling access active.`);
      setSelectedInvoice(null);
      fetchInvoices();
    } catch (err: any) {
      setError(err.message || 'Error settling invoice');
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-zinc-400">
        <Link href="/dashboard/billing" className="hover:text-white flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Postpaid Usage & Billing
        </Link>
        <span>/</span>
        <span className="text-zinc-200">Tax Invoices & GST Receipts</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-brand" />
            Tax Invoices & Statements
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Official GST-compliant tax invoices generated at the end of each billing cycle.
          </p>
        </div>

        <button
          onClick={fetchInvoices}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800 text-xs font-medium transition-colors"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {paySuccess && (
        <div className="p-4 rounded-xl border bg-emerald-500/10 border-emerald-500/30 text-emerald-300 text-sm flex items-center justify-between">
          <span>{paySuccess}</span>
          <button onClick={() => setPaySuccess(null)} className="text-xs underline hover:no-underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl border bg-rose-500/10 border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      {/* Invoices List */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-900/90 text-zinc-400 border-b border-zinc-800 font-medium">
              <tr>
                <th className="py-3.5 px-4">Invoice #</th>
                <th className="py-3.5 px-4">Billing Period</th>
                <th className="py-3.5 px-4">Calls / Minutes</th>
                <th className="py-3.5 px-4">Subtotal</th>
                <th className="py-3.5 px-4">GST (18%)</th>
                <th className="py-3.5 px-4">Total Amount</th>
                <th className="py-3.5 px-4">Due Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50 text-zinc-300">
              {loading && invoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-zinc-500">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-zinc-500">
                    No closed cycle invoices yet. Usage is accumulating in your unbilled ledger on the billing overview page.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-white whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-400 whitespace-nowrap">
                      {new Date(inv.periodStart).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} –{' '}
                      {new Date(inv.periodEnd).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300">
                      {inv.connectedCalls} calls ({inv.billableMinutes} mins)
                    </td>
                    <td className="py-3.5 px-4">₹{inv.subtotalInr.toFixed(2)}</td>
                    <td className="py-3.5 px-4 text-zinc-400">₹{inv.taxInr.toFixed(2)}</td>
                    <td className="py-3.5 px-4 font-bold text-white whitespace-nowrap">
                      ₹{inv.totalAmountInr.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-400 whitespace-nowrap">
                      {new Date(inv.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : inv.status === 'OVERDUE'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedInvoice(inv)}
                        className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white text-[11px] font-medium transition-colors"
                      >
                        View Invoice
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Detail & Receipt Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-brand" />
                <h3 className="font-bold text-base text-white">GST Tax Invoice: {selectedInvoice.invoiceNumber}</h3>
              </div>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs text-zinc-300">
              {/* Companies Header */}
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-zinc-800/80">
                <div>
                  <div className="font-bold text-white text-sm">INDIA CALLING AI SAAS</div>
                  <div className="text-zinc-400 mt-1">Enterprise Voice AI Platform</div>
                  <div className="text-zinc-400">Bengaluru, Karnataka, India</div>
                  <div className="text-zinc-400">GSTIN: 29AABCU9603R1ZM</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-white">Billed To:</div>
                  <div className="text-zinc-200 font-medium mt-1">{organization?.name || 'Client Organization'}</div>
                  <div className="text-zinc-400">Industry: {organization?.industry || 'Enterprise'}</div>
                  <div className="text-zinc-400">
                    Cycle: {selectedInvoice.billingCycle} ({new Date(selectedInvoice.issueDate).toLocaleDateString('en-IN')})
                  </div>
                </div>
              </div>

              {/* Status and Due Date */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                <div>
                  <span className="text-zinc-400">Status: </span>
                  <span
                    className={`font-semibold ml-1 ${
                      selectedInvoice.status === 'PAID'
                        ? 'text-emerald-400'
                        : selectedInvoice.status === 'OVERDUE'
                        ? 'text-rose-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {selectedInvoice.status}
                  </span>
                  {selectedInvoice.paidAt && (
                    <span className="text-zinc-500 ml-2">
                      (Settled on {new Date(selectedInvoice.paidAt).toLocaleDateString('en-IN')})
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-zinc-400">Payment Due: </span>
                  <span className="font-semibold text-white ml-1">
                    {new Date(selectedInvoice.dueDate).toLocaleDateString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Line Items */}
              <div>
                <table className="w-full text-left">
                  <thead className="border-b border-zinc-800 text-zinc-400 pb-2">
                    <tr>
                      <th className="py-2">Description</th>
                      <th className="py-2 text-right">Units</th>
                      <th className="py-2 text-right">Rate</th>
                      <th className="py-2 text-right">Amount (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/40">
                    <tr>
                      <td className="py-3">
                        <div className="font-medium text-white">Postpaid Telephony & Voice AI Execution</div>
                        <div className="text-zinc-400 text-[10px]">
                          {selectedInvoice.connectedCalls} connected calls across campaign & manual dispatches
                        </div>
                      </td>
                      <td className="py-3 text-right">{selectedInvoice.billableMinutes} mins</td>
                      <td className="py-3 text-right">₹3.50</td>
                      <td className="py-3 text-right font-medium text-white">
                        ₹{selectedInvoice.subtotalInr.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="border-t border-zinc-800 pt-4 space-y-1.5 max-w-xs ml-auto text-right">
                <div className="flex justify-between text-zinc-400">
                  <span>Subtotal:</span>
                  <span>₹{selectedInvoice.subtotalInr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>GST (18% IGST / CGST+SGST):</span>
                  <span>₹{selectedInvoice.taxInr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-zinc-800">
                  <span>Total Due:</span>
                  <span>₹{selectedInvoice.totalAmountInr.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-zinc-800 bg-zinc-900/60 flex items-center justify-between">
              <button
                onClick={() => window.print()}
                className="px-3.5 py-1.5 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>

              {selectedInvoice.status !== 'PAID' && (
                <button
                  onClick={() => handlePayInvoice(selectedInvoice.id)}
                  disabled={paying}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors flex items-center gap-1.5"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  {paying ? 'Processing Settlement...' : 'Settle Invoice (₹' + selectedInvoice.totalAmountInr.toFixed(2) + ')'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
