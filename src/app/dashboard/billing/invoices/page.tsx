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
  Info,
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

// Marking an invoice paid is restricted to IndiaCalling platform admins (super-admin billing console).
// The record-payment flow below stays wired to the API but is hidden for workspace users.
const CAN_RECORD_PAYMENT = false;

function formatStatus(status: string) {
  const t = (status || '').replace(/_/g, ' ').toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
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
    setPayRef('');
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
        throw new Error('Enter an amount greater than zero.');
      }
      if (!payRef.trim()) {
        throw new Error('Enter the UTR or transaction ID from your bank so the payment can be matched.');
      }

      const res = await fetch('/api/billing/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pay',
          invoiceId: selectedInvoice.id,
          amount: amountNum,
          paymentMethod: payMethod,
          paymentReference: payRef.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record payment');

      const successMsg = `${data.message || 'Payment recorded.'} The IndiaCalling team matches it against your bank reference.`;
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
      label: 'Partially paid',
      count: invoices.filter((i) => i.status === 'PARTIALLY_PAID').length,
    },
    { id: 'PAID', label: 'Paid', count: invoices.filter((i) => i.status === 'PAID').length },
    { id: 'OVERDUE', label: 'Overdue', count: invoices.filter((i) => i.status === 'OVERDUE').length },
  ];

  const columns: DataTableColumn<Invoice>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice',
      render: (inv) => (
        <span className="font-mono text-xs font-semibold text-[#17150F] whitespace-nowrap">
          {inv.invoiceNumber}
        </span>
      ),
    },
    {
      key: 'period',
      header: 'Period',
      render: (inv) => (
        <span className="text-xs text-[#6E6556] whitespace-nowrap">
          {formatInOrgTimezone(inv.periodStart, { day: '2-digit', month: 'short' })} –{' '}
          {formatInOrgTimezone(inv.periodEnd, { day: '2-digit', month: 'short' })}
        </span>
      ),
    },
    {
      key: 'usage',
      header: 'Usage',
      render: (inv) => (
        <span className="text-xs text-[#17150F] whitespace-nowrap">
          {inv.connectedCalls} calls ({inv.billableMinutes} mins)
        </span>
      ),
    },
    {
      key: 'subtotalInr',
      header: 'Subtotal',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs text-[#6E6556]">₹{inv.subtotalInr.toFixed(2)}</span>
      ),
    },
    {
      key: 'taxInr',
      header: 'GST',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs text-[#6E6556]">₹{inv.taxInr.toFixed(2)}</span>
      ),
    },
    {
      key: 'totalAmountInr',
      header: 'Total',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-semibold text-[#17150F] whitespace-nowrap">
          ₹{inv.totalAmountInr.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'amountPaidInr',
      header: 'Paid',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-medium text-[#138A4B] whitespace-nowrap">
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
            inv.outstandingBalanceInr > 0 ? 'text-[#E65C00]' : 'text-[#6E6556]'
          }`}
        >
          ₹{inv.outstandingBalanceInr.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due',
      render: (inv) => (
        <span className="text-xs text-[#6E6556] whitespace-nowrap">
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
          {formatStatus(inv.status)}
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
            <Button variant="outline" size="sm" leftIcon={<Download className="w-3.5 h-3.5 text-[#E65C00]" />}>
              PDF
            </Button>
          </a>
          {CAN_RECORD_PAYMENT && inv.outstandingBalanceInr > 0 && (
            <Button variant="primary" size="sm" onClick={() => openPaymentModal(inv)}>
              Record payment
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Invoices"
        subtitle="Tax invoices for your workspace, with what is paid and what is still due."
        breadcrumbs={[
          { label: 'Billing', href: '/dashboard/billing' },
          { label: 'Invoices' },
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
        <div className="p-4 rounded-2xl border bg-[#EEF7EF] border-[#C7E8D0] text-[#0F7240] text-xs flex items-center justify-between">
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
        <div className="p-4 rounded-2xl border bg-[#FDF1EF] border-[#F3C9C2] text-[#A61F1F] text-xs flex items-center justify-between">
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

      <div className="flex items-start gap-3 rounded-2xl border border-[#E6DFD1] bg-[#FAF7F0] px-4 py-3 text-xs text-[#6E6556] leading-relaxed">
        <Info className="w-4 h-4 text-[#2F5E8C] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          Online payment isn&apos;t connected yet, so invoices can&apos;t be paid on this page. Pay by bank transfer
          (NEFT, RTGS or UPI) as agreed with IndiaCalling and send them your UTR number. The IndiaCalling team
          confirms the payment and marks the invoice paid; it then shows here as paid.
        </p>
      </div>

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
              title={invoices.length === 0 ? 'No invoices yet' : 'No invoices with this status'}
              description={
                invoices.length === 0
                  ? 'Invoices are issued when a billing cycle closes.'
                  : 'Choose another status to see more invoices.'
              }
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
              <FileText className="w-4 h-4 text-[#E65C00]" />
              Invoice {selectedInvoice.invoiceNumber}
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
                  leftIcon={<Download className="w-3.5 h-3.5 text-[#E65C00]" />}
                >
                  Download PDF
                </Button>
              </a>
              {CAN_RECORD_PAYMENT && selectedInvoice.outstandingBalanceInr > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => openPaymentModal(selectedInvoice)}
                  leftIcon={<CreditCard className="w-3.5 h-3.5" />}
                >
                  Record payment
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {selectedInvoice && (
          <div className="space-y-6 text-xs text-[#17150F]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#E6DFD1]">
              <div>
                <div className="mb-2">
                  <IndiaCallingLogo size="sm" showBadge={false} />
                </div>
                <div className="text-[#6E6556] text-xs mt-0.5">
                  Enterprise AI voice and telephony platform
                </div>
                <div className="text-[#6E6556] text-xs">Bengaluru, Karnataka, India</div>
              </div>
              <div className="sm:text-right">
                <div className="font-semibold text-[#6E6556]">Billed To</div>
                <div className="text-[#17150F] font-semibold text-sm mt-0.5">
                  {organization?.displayName || organization?.name || 'Client Organization'}
                </div>
                <div className="text-[#6E6556] text-xs">
                  Industry: {organization?.industry || 'Enterprise'}
                </div>
                <div className="text-[#6E6556] text-xs mt-1">
                  Billing Period: {formatEventDate(selectedInvoice.periodStart)} –{' '}
                  {formatEventDate(selectedInvoice.periodEnd)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1]">
              <div>
                <span className="text-[#6E6556] block text-[11px] font-medium">
                  Status
                </span>
                <div className="mt-1">
                  <Badge variant={getStatusVariant(selectedInvoice.status)} dot>
                    {formatStatus(selectedInvoice.status)}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-[#6E6556] block text-[11px] font-medium">
                  Payment Due
                </span>
                <span className="font-semibold text-[#17150F] text-xs mt-1 block">
                  {formatEventDate(selectedInvoice.dueDate)}
                </span>
              </div>
              <div>
                <span className="text-[#6E6556] block text-[11px] font-medium">
                  Amount Settled
                </span>
                <span className="font-mono font-semibold text-[#138A4B] text-xs mt-1 block">
                  ₹{selectedInvoice.amountPaidInr.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-[#6E6556] block text-[11px] font-medium">
                  Outstanding
                </span>
                <span
                  className={`font-mono font-semibold text-xs mt-1 block ${
                    selectedInvoice.outstandingBalanceInr > 0
                      ? 'text-[#E65C00]'
                      : 'text-[#6E6556]'
                  }`}
                >
                  ₹{selectedInvoice.outstandingBalanceInr.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E6DFD1] text-[#6E6556] text-[11px] font-medium">
                  <tr>
                    <th className="py-2.5">Description</th>
                    <th className="py-2.5 text-right">Units</th>
                    <th className="py-2.5 text-right">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DFD1]">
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
                        <tr key={idx} className="hover:bg-[#FAF7F0] transition-colors">
                          <td className="py-3 pr-3">
                            <div className="font-medium text-[#17150F]">{description}</div>
                            {item.recipientPhone && (
                              <div className="text-[10px] text-[#6E6556] font-mono mt-0.5">
                                Recipient: {item.recipientPhone}, {formatStatus(item.status || 'COMPLETED')}
                              </div>
                            )}
                          </td>
                          <td className="py-3 text-right text-[#6E6556] font-mono">{units}</td>
                          <td className="py-3 text-right font-mono font-semibold text-[#17150F]">
                            ₹{parseFloat(String(item.amountInr)).toFixed(2)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td className="py-3">
                        <div className="font-medium text-[#17150F]">
                          Postpaid Telephony &amp; Voice AI Execution
                        </div>
                        <div className="text-[#6E6556] text-[10px]">
                          {selectedInvoice.connectedCalls} connected calls across dispatches
                        </div>
                      </td>
                      <td className="py-3 text-right text-[#6E6556] font-mono">
                        {selectedInvoice.billableMinutes} mins
                      </td>
                      <td className="py-3 text-right font-mono font-semibold text-[#17150F]">
                        ₹{selectedInvoice.subtotalInr.toFixed(2)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-[#E6DFD1] pt-4 space-y-2 max-w-xs ml-auto text-right text-xs">
              <div className="flex justify-between text-[#6E6556]">
                <span>Subtotal</span>
                <span className="font-mono font-medium text-[#17150F]">
                  ₹{selectedInvoice.subtotalInr.toFixed(2)}
                </span>
              </div>
              {selectedInvoice.taxBreakdown && selectedInvoice.taxBreakdown.length > 0 ? (
                selectedInvoice.taxBreakdown.map((tb, idx) => (
                  <div key={idx} className="flex justify-between text-[#6E6556]">
                    <span>{tb.taxType}</span>
                    <span className="font-mono font-medium text-[#17150F]">
                      ₹{tb.amountInr.toFixed(2)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="flex justify-between text-[#6E6556]">
                  <span>GST (18%)</span>
                  <span className="font-mono font-medium text-[#17150F]">
                    ₹{selectedInvoice.taxInr.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-[#17150F] pt-2 border-t border-[#E6DFD1]">
                <span>Total Amount Due</span>
                <span className="font-mono">₹{selectedInvoice.totalAmountInr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs text-[#138A4B] font-semibold">
                <span>Amount Paid</span>
                <span className="font-mono">₹{selectedInvoice.amountPaidInr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-[#E65C00]">
                <span>Remaining Outstanding</span>
                <span className="font-mono">
                  ₹{selectedInvoice.outstandingBalanceInr.toFixed(2)}
                </span>
              </div>
            </div>

            {selectedInvoice.payments && selectedInvoice.payments.length > 0 && (
              <div className="border-t border-[#E6DFD1] pt-4">
                <h4 className="text-xs font-semibold text-[#17150F] mb-2">
                  Recorded payments
                </h4>
                <div className="rounded-xl border border-[#E6DFD1] overflow-hidden bg-[#FFFDF8]">
                  <table className="w-full text-[11px] text-left">
                    <thead className="bg-[#FAF7F0] text-[#6E6556] font-semibold border-b border-[#E6DFD1]">
                      <tr>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Method</th>
                        <th className="p-2.5">Reference</th>
                        <th className="p-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DFD1]">
                      {selectedInvoice.payments.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAF7F0]">
                          <td className="p-2.5 text-[#6E6556]">{formatEventDate(p.createdAt)}</td>
                          <td className="p-2.5 font-medium text-[#17150F]">{p.paymentMethod}</td>
                          <td className="p-2.5 font-mono text-[#6E6556]">{p.paymentReference}</td>
                          <td className="p-2.5 text-right font-mono font-semibold text-[#138A4B]">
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
            <CreditCard className="w-4 h-4 text-[#138A4B]" />
            Record a bank payment
          </span>
        }
      >
        {selectedInvoice && (
          <form onSubmit={handlePayInvoice} className="space-y-4">
            <p className="text-xs text-[#6E6556] leading-relaxed">
              This does not charge you. It records a transfer you have already made so it can be matched to this
              invoice.
            </p>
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
                  <span className="text-[11px] font-normal text-[#6E6556]">
                    Outstanding: ₹{selectedInvoice.outstandingBalanceInr.toFixed(2)}
                  </span>
                </span>
              }
              hint="The full or partial amount you transferred. The outstanding balance updates once recorded."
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

            <FormField label="How you paid">
              <Select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                options={[
                  { value: 'NEFT', label: 'NEFT / RTGS Bank Transfer' },
                  { value: 'UPI', label: 'UPI transfer' },
                  { value: 'CARD', label: 'Card (paid outside IndiaCalling)' },
                  { value: 'NETBANKING', label: 'Net banking' },
                ]}
              />
            </FormField>

            <FormField label="UTR or transaction ID" required hint="From your bank statement or payment confirmation.">
              <Input
                type="text"
                required
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="e.g. UTR / Transaction ID"
                className="font-mono"
              />
            </FormField>

            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E6DFD1]">
              <Button variant="outline" size="sm" onClick={() => setShowPayModal(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={paying}>
                {paying ? 'Recording...' : 'Record payment'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
