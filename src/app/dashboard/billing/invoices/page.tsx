'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  RotateCw,
  Download,
  CheckCircle2,
  AlertCircle,
  Receipt,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  PageHeader,
  Tabs,
  DataTable,
  Badge,
  Button,
  Modal,
  FormField,
  Input,
  Select,
  EmptyState,
  TableSkeleton,
  useToast,
} from '@/components/ui';
import type { DataTableColumn, TabItem } from '@/components/ui';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { formatEventDate, formatInOrgTimezone } from '@/lib/utils/dateTime';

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

function getStatusVariant(status: string): 'success' | 'warning' | 'error' | 'info' {
  switch (status) {
    case 'PAID':
      return 'success';
    case 'PARTIALLY_PAID':
      return 'warning';
    case 'OVERDUE':
      return 'error';
    default:
      return 'info';
  }
}

export default function InvoicesPage() {
  const { organization } = useAuth();
  const { toast } = useToast();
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

  const fetchInvoices = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/billing/invoices');
      if (!res.ok) throw new Error('Failed to load invoices');
      const data = await res.json();
      setInvoices(data.invoices || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error loading invoices';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const openInvoiceDetails = async (inv: Invoice) => {
    setSelectedInvoice(inv);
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

      const successMsg = data.message || 'Payment recorded successfully.';
      setPaySuccess(successMsg);
      toast.success(successMsg);
      setShowPayModal(false);
      setSelectedInvoice(null);
      fetchInvoices();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error recording payment';
      setError(msg);
      toast.error(msg);
    } finally {
      setPaying(false);
    }
  };

  const filteredInvoices = invoices.filter((inv) => {
    if (statusFilter === 'ALL') return true;
    return inv.status === statusFilter;
  });

  const filterTabs: TabItem[] = [
    { id: 'ALL', label: 'All', count: invoices.length },
    { id: 'ISSUED', label: 'Issued', count: invoices.filter((i) => i.status === 'ISSUED').length },
    {
      id: 'PARTIALLY_PAID',
      label: 'Partially Paid',
      count: invoices.filter((i) => i.status === 'PARTIALLY_PAID').length,
    },
    { id: 'PAID', label: 'Paid', count: invoices.filter((i) => i.status === 'PAID').length },
    { id: 'OVERDUE', label: 'Overdue', count: invoices.filter((i) => i.status === 'OVERDUE').length },
  ];

  const columns: DataTableColumn<Invoice>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (inv) => (
        <span className="font-mono text-xs font-semibold text-[#18181B] whitespace-nowrap">
          {inv.invoiceNumber}
        </span>
      ),
    },
    {
      key: 'period',
      header: 'Billing Period',
      render: (inv) => (
        <span className="text-xs text-[#71717A] whitespace-nowrap">
          {formatInOrgTimezone(inv.periodStart, { day: '2-digit', month: 'short' })} –{' '}
          {formatInOrgTimezone(inv.periodEnd, { day: '2-digit', month: 'short' })}
        </span>
      ),
    },
    {
      key: 'usage',
      header: 'Usage',
      render: (inv) => (
        <span className="text-xs text-[#18181B] whitespace-nowrap">
          {inv.connectedCalls} calls ({inv.billableMinutes} mins)
        </span>
      ),
    },
    {
      key: 'subtotalInr',
      header: 'Subtotal',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs text-[#71717A]">₹{inv.subtotalInr.toFixed(2)}</span>
      ),
    },
    {
      key: 'taxInr',
      header: 'GST',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs text-[#71717A]">₹{inv.taxInr.toFixed(2)}</span>
      ),
    },
    {
      key: 'totalAmountInr',
      header: 'Total',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-semibold text-[#18181B] whitespace-nowrap">
          ₹{inv.totalAmountInr.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'amountPaidInr',
      header: 'Paid',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-medium text-[#16A34A] whitespace-nowrap">
          ₹{inv.amountPaidInr.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'outstandingBalanceInr',
      header: 'Outstanding',
      align: 'right',
      render: (inv) => (
        <span
          className={`font-mono text-xs font-semibold whitespace-nowrap ${
            inv.outstandingBalanceInr > 0 ? 'text-[#EA580C]' : 'text-[#71717A]'
          }`}
        >
          ₹{inv.outstandingBalanceInr.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (inv) => (
        <span className="text-xs text-[#71717A] whitespace-nowrap">
          {formatEventDate(inv.dueDate)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (inv) => (
        <Badge variant={getStatusVariant(inv.status)} dot>
          {inv.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (inv) => (
        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Button variant="outline" size="sm" onClick={() => openInvoiceDetails(inv)}>
            View
          </Button>
          <a
            href={`/api/billing/invoices/${inv.id}/pdf`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm" leftIcon={<Download className="w-3.5 h-3.5 text-[#EA580C]" />}>
              PDF
            </Button>
          </a>
          {inv.outstandingBalanceInr > 0 && (
            <Button variant="primary" size="sm" onClick={() => openPaymentModal(inv)}>
              Settle
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Tax Invoices & GST Receipts"
        subtitle="Official GST-compliant tax invoices. Supports full and partial payment recording."
        breadcrumbs={[
          { label: 'Billing & Usage', href: '/dashboard/billing' },
          { label: 'Tax Invoices & GST Receipts' },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchInvoices}
            loading={loading}
            leftIcon={!loading ? <RotateCw className="w-3.5 h-3.5" /> : undefined}
          >
            Refresh
          </Button>
        }
      />

      {paySuccess && (
        <div className="p-4 rounded-2xl border bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D] text-xs flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {paySuccess}
          </span>
          <button
            type="button"
            onClick={() => setPaySuccess(null)}
            className="text-xs underline hover:no-underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl border bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] text-xs flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs underline hover:no-underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      <Tabs
        items={filterTabs}
        value={statusFilter}
        onChange={setStatusFilter}
        ariaLabel="Filter invoices by status"
      />

      {loading && invoices.length === 0 ? (
        <TableSkeleton rows={5} cols={7} />
      ) : (
        <DataTable
          columns={columns}
          data={filteredInvoices}
          rowKey={(inv) => inv.id}
          loading={loading}
          emptyState={
            <EmptyState
              icon={<Receipt className="w-5 h-5" />}
              title="No invoices match the selected filter"
              description="Try switching status tabs or wait until the current billing cycle closes."
            />
          }
        />
      )}

      {/* Invoice Detail Modal */}
      <Modal
        open={Boolean(selectedInvoice && !showPayModal)}
        onClose={() => setSelectedInvoice(null)}
        size="lg"
        title={
          selectedInvoice ? (
            <span className="inline-flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#EA580C]" />
              Tax Invoice: {selectedInvoice.invoiceNumber}
            </span>
          ) : undefined
        }
        footer={
          selectedInvoice ? (
            <div className="w-full flex items-center justify-between gap-2">
              <a
                href={`/api/billing/invoices/${selectedInvoice.id}/pdf`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Download className="w-3.5 h-3.5 text-[#EA580C]" />}
                >
                  Download PDF
                </Button>
              </a>
              {selectedInvoice.outstandingBalanceInr > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => openPaymentModal(selectedInvoice)}
                  leftIcon={<CreditCard className="w-3.5 h-3.5" />}
                >
                  Settle Invoice (₹{selectedInvoice.outstandingBalanceInr.toFixed(2)})
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {selectedInvoice && (
          <div className="space-y-6 text-xs text-[#18181B]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#E4E4E7]">
              <div>
                <div className="mb-2">
                  <IndiaCallingLogo size="sm" showBadge={false} />
                </div>
                <div className="font-semibold text-[#18181B] text-sm">
                  India Calling Technologies Pvt Ltd
                </div>
                <div className="text-[#71717A] text-xs mt-0.5">
                  Enterprise Autonomous Voice AI Platform
                </div>
                <div className="text-[#71717A] text-xs">
                  Bengaluru, Karnataka, India • PIN 560001
                </div>
              </div>
              <div className="sm:text-right">
                <div className="font-semibold text-[#71717A]">Billed To</div>
                <div className="text-[#18181B] font-semibold text-sm mt-0.5">
                  {organization?.displayName || organization?.name || 'Client Organization'}
                </div>
                <div className="text-[#71717A] text-xs">
                  Industry: {organization?.industry || 'Enterprise'}
                </div>
                <div className="text-[#71717A] text-xs mt-1">
                  Billing Period: {formatEventDate(selectedInvoice.periodStart)} –{' '}
                  {formatEventDate(selectedInvoice.periodEnd)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
              <div>
                <span className="text-[#71717A] block text-[10px] uppercase tracking-wider font-semibold">
                  Status
                </span>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(selectedInvoice.status)} dot>
                    {selectedInvoice.status.replace('_', ' ')}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-[#71717A] block text-[10px] uppercase tracking-wider font-semibold">
                  Payment Due
                </span>
                <span className="font-semibold text-[#18181B] text-xs mt-1 block">
                  {formatEventDate(selectedInvoice.dueDate)}
                </span>
              </div>
              <div>
                <span className="text-[#71717A] block text-[10px] uppercase tracking-wider font-semibold">
                  Amount Settled
                </span>
                <span className="font-mono font-semibold text-[#16A34A] text-xs mt-1 block">
                  ₹{selectedInvoice.amountPaidInr.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-[#71717A] block text-[10px] uppercase tracking-wider font-semibold">
                  Outstanding
                </span>
                <span
                  className={`font-mono font-semibold text-xs mt-1 block ${
                    selectedInvoice.outstandingBalanceInr > 0
                      ? 'text-[#EA580C]'
                      : 'text-[#71717A]'
                  }`}
                >
                  ₹{selectedInvoice.outstandingBalanceInr.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E4E4E7] text-[#71717A] text-[11px] uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-2.5">Description</th>
                    <th className="py-2.5 text-right">Units</th>
                    <th className="py-2.5 text-right">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {selectedInvoice.itemizedCharges.length > 0 ? (
                    selectedInvoice.itemizedCharges.map((item, idx) => {
                      const description =
                        item.description ||
                        (item.recipientPhone
                          ? `Voice Call to ${item.recipientPhone} (${item.durationSeconds || 0}s duration, ${item.billableMinutes || 1} min billed)`
                          : item.callId
                            ? `Voice Call Session (${item.durationSeconds || 0}s, ${item.billableMinutes || 1} min billed)`
                            : 'Voice Telephony Execution Charge');

                      const units =
                        item.units ||
                        (item.billableMinutes ? `${item.billableMinutes} min` : '1 call');

                      return (
                        <tr key={idx} className="hover:bg-[#FAFAFA] transition-colors">
                          <td className="py-3 pr-3">
                            <div className="font-medium text-[#18181B]">{description}</div>
                            {item.recipientPhone && (
                              <div className="text-[10px] text-[#71717A] font-mono mt-0.5">
                                Recipient: {item.recipientPhone} • {item.status || 'COMPLETED'}
                              </div>
                            )}
                          </td>
                          <td className="py-3 text-right text-[#71717A] font-mono">{units}</td>
                          <td className="py-3 text-right font-mono font-semibold text-[#18181B]">
                            ₹{parseFloat(String(item.amountInr)).toFixed(2)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td className="py-3">
                        <div className="font-medium text-[#18181B]">
                          Postpaid Telephony &amp; Voice AI Execution
                        </div>
                        <div className="text-[#71717A] text-[10px]">
                          {selectedInvoice.connectedCalls} connected calls across dispatches
                        </div>
                      </td>
                      <td className="py-3 text-right text-[#71717A] font-mono">
                        {selectedInvoice.billableMinutes} mins
                      </td>
                      <td className="py-3 text-right font-mono font-semibold text-[#18181B]">
                        ₹{selectedInvoice.subtotalInr.toFixed(2)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-[#E4E4E7] pt-4 space-y-2 max-w-xs ml-auto text-right text-xs">
              <div className="flex justify-between text-[#71717A]">
                <span>Subtotal</span>
                <span className="font-mono font-medium text-[#18181B]">
                  ₹{selectedInvoice.subtotalInr.toFixed(2)}
                </span>
              </div>
              {selectedInvoice.taxBreakdown && selectedInvoice.taxBreakdown.length > 0 ? (
                selectedInvoice.taxBreakdown.map((tb, idx) => (
                  <div key={idx} className="flex justify-between text-[#71717A]">
                    <span>{tb.taxType}</span>
                    <span className="font-mono font-medium text-[#18181B]">
                      ₹{tb.amountInr.toFixed(2)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="flex justify-between text-[#71717A]">
                  <span>GST (18%)</span>
                  <span className="font-mono font-medium text-[#18181B]">
                    ₹{selectedInvoice.taxInr.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-[#18181B] pt-2 border-t border-[#E4E4E7]">
                <span>Total Amount Due</span>
                <span className="font-mono">₹{selectedInvoice.totalAmountInr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs text-[#16A34A] font-semibold">
                <span>Amount Paid</span>
                <span className="font-mono">₹{selectedInvoice.amountPaidInr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-[#EA580C]">
                <span>Remaining Outstanding</span>
                <span className="font-mono">
                  ₹{selectedInvoice.outstandingBalanceInr.toFixed(2)}
                </span>
              </div>
            </div>

            {selectedInvoice.payments && selectedInvoice.payments.length > 0 && (
              <div className="border-t border-[#E4E4E7] pt-4">
                <h4 className="text-xs font-semibold text-[#18181B] mb-2">
                  Recorded Payment Receipts
                </h4>
                <div className="rounded-xl border border-[#E4E4E7] overflow-hidden bg-white">
                  <table className="w-full text-[11px] text-left">
                    <thead className="bg-[#FAFAFA] text-[#71717A] font-semibold border-b border-[#E4E4E7]">
                      <tr>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Method</th>
                        <th className="p-2.5">Reference</th>
                        <th className="p-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4E7]">
                      {selectedInvoice.payments.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAFAFA]">
                          <td className="p-2.5 text-[#71717A]">{formatEventDate(p.createdAt)}</td>
                          <td className="p-2.5 font-medium text-[#18181B]">{p.paymentMethod}</td>
                          <td className="p-2.5 font-mono text-[#71717A]">{p.paymentReference}</td>
                          <td className="p-2.5 text-right font-mono font-semibold text-[#16A34A]">
                            ₹{p.amountInr.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(showPayModal && selectedInvoice)}
        onClose={() => setShowPayModal(false)}
        size="sm"
        title={
          <span className="inline-flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#16A34A]" />
            Record Invoice Payment
          </span>
        }
      >
        {selectedInvoice && (
          <form onSubmit={handlePayInvoice} className="space-y-4">
            <FormField label="Invoice Number">
              <Input
                type="text"
                disabled
                value={selectedInvoice.invoiceNumber}
                className="font-mono"
              />
            </FormField>

            <FormField
              label={
                <span className="flex items-center justify-between w-full">
                  <span>Payment Amount (INR)</span>
                  <span className="text-[11px] font-normal text-[#71717A]">
                    Outstanding: ₹{selectedInvoice.outstandingBalanceInr.toFixed(2)}
                  </span>
                </span>
              }
              hint="Enter full or partial payment amount. Server validates and updates remaining balance."
              required
            >
              <Input
                type="number"
                step="0.01"
                min="1"
                max={selectedInvoice.outstandingBalanceInr}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="font-mono font-semibold"
              />
            </FormField>

            <FormField label="Payment Method">
              <Select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                options={[
                  { value: 'NEFT', label: 'NEFT / RTGS Bank Transfer' },
                  { value: 'UPI', label: 'UPI AutoPay / QR' },
                  { value: 'CARD', label: 'Corporate Debit / Credit Card' },
                  { value: 'NETBANKING', label: 'Net Banking' },
                ]}
              />
            </FormField>

            <FormField label="Payment Reference / UTR Number" required>
              <Input
                type="text"
                required
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="e.g. UTR / Transaction ID"
                className="font-mono"
              />
            </FormField>

            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E4E4E7]">
              <Button variant="outline" size="sm" onClick={() => setShowPayModal(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={paying}>
                {paying ? 'Recording...' : 'Confirm Payment'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
