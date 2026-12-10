import { db } from '@/lib/db/db';
import { CUSTOMER_RATE_PER_MIN, resolveCallRate } from '@/lib/billing/rates';

export interface DemoGstInfo {
  registrationStatus: 'Not Registered';
  gstin: 'DEMO-NOT-REGISTERED';
  taxMode: 'Demonstration Only';
  taxRatePercent: number;
  taxableAmountInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  totalTaxInr: number;
  totalIllustrativeAmountInr: number;
}

export interface DemoInvoice {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  periodStart: string;
  periodEnd: string;
  totalCalls: number;
  billableMinutes: number;
  subtotalInr: number;
  taxRatePercent: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  taxInr: number;
  totalAmountInr: number;
  amountPaidInr: number;
  status: string;
  itemizedCharges: any[];
  createdAt: string;
}

export interface DemoPayment {
  id: string;
  organizationId: string;
  demoInvoiceId: string | null;
  demoInvoiceNumber: string | null;
  amountInr: number;
  paymentMethod: string;
  paymentReference: string;
  status: string;
  notes: string;
  createdAt: string;
}

export class DemoBillingService {
  /**
   * billable_minutes = MAX(1, CEIL(duration_seconds / 60))
   * call_charge = billable_minutes * rate
   */
  public calculateCallCharge(
    durationSeconds: number,
    ratePerMin: number = CUSTOMER_RATE_PER_MIN
  ): { billableMinutes: number; amountInr: number } {
    const sec = Math.max(0, Math.floor(Number(durationSeconds) || 0));
    const billableMinutes = Math.max(1, Math.ceil(sec / 60));
    const amountInr = Number(((billableMinutes * Math.round(ratePerMin * 100)) / 100).toFixed(2));
    return { billableMinutes, amountInr };
  }

  /**
   * Returns comprehensive Demo Billing Overview:
   * - Demo Payment details (Decorative non-payable QR, Payment Gateway: Not Integrated)
   * - Demo GST & Tax breakdown (Not Registered, DEMO-NOT-REGISTERED, Demonstration Only)
   * - List of demo invoices and sample/recorded demo payments
   */
  async getDemoOverview(organizationId: string, customTaxRate = 18.0) {
    // 1. Fetch eligible calls from call_records for real calculations
    const callsRes = await db.query(
      `
      SELECT id, duration_seconds, billable_duration_seconds, status, created_at, rate_per_minute
      FROM public.call_records
      WHERE organization_id = $1
      ORDER BY created_at DESC
      LIMIT 100;
      `,
      [organizationId]
    );

    let totalCalls = callsRes.rowCount ?? 0;
    let totalBillableMinutes = 0;
    let totalSubtotalInr = 0;

    if (totalCalls > 0) {
      for (const row of callsRes.rows) {
        const sec = Number(row.billable_duration_seconds || row.duration_seconds || 0);
        const { billableMinutes, amountInr } = this.calculateCallCharge(sec, resolveCallRate(row.created_at, row.rate_per_minute));
        totalBillableMinutes += billableMinutes;
        totalSubtotalInr += amountInr;
      }
    } else {
      // Illustrative sample figures if organization has zero calls
      totalCalls = 12;
      totalBillableMinutes = 24;
      totalSubtotalInr = Number((24 * CUSTOMER_RATE_PER_MIN).toFixed(2));
    }

    totalSubtotalInr = Number(totalSubtotalInr.toFixed(2));

    // 2. Compute illustrative GST
    const taxRate = Math.max(0, Math.min(100, Number(customTaxRate) || 18.0));
    const totalTaxPaise = Math.round(totalSubtotalInr * 100 * (taxRate / 100));
    const totalTaxInr = Number((totalTaxPaise / 100).toFixed(2));
    const halfTaxPaise = Math.round(totalTaxPaise / 2);
    const cgstInr = Number((halfTaxPaise / 100).toFixed(2));
    const sgstInr = Number(((totalTaxPaise - halfTaxPaise) / 100).toFixed(2));
    const totalIllustrativeInr = Number((totalSubtotalInr + totalTaxInr).toFixed(2));

    const demoGst: DemoGstInfo = {
      registrationStatus: 'Not Registered',
      gstin: 'DEMO-NOT-REGISTERED',
      taxMode: 'Demonstration Only',
      taxRatePercent: taxRate,
      taxableAmountInr: totalSubtotalInr,
      cgstInr,
      sgstInr,
      igstInr: totalTaxInr,
      totalTaxInr,
      totalIllustrativeAmountInr: totalIllustrativeInr,
    };

    // 3. Fetch demo invoices
    const invRes = await db.query(
      `
      SELECT * FROM public.demo_invoices
      WHERE organization_id = $1
      ORDER BY created_at DESC
      LIMIT 50;
      `,
      [organizationId]
    );

    const demoInvoices: DemoInvoice[] = invRes.rows.map((r: any) => ({
      id: r.id,
      organizationId: r.organization_id,
      invoiceNumber: r.invoice_number,
      periodStart: r.billing_period_start || r.period_start || new Date().toISOString(),
      periodEnd: r.billing_period_end || r.period_end || new Date().toISOString(),
      totalCalls: r.total_calls ?? r.call_count ?? 0,
      billableMinutes: r.billable_minutes ?? 0,
      subtotalInr: parseFloat(r.subtotal_inr || r.taxable_amount_inr || '0'),
      taxRatePercent: parseFloat(r.tax_rate_percent || '18'),
      cgstInr: parseFloat(r.cgst_inr || r.cgst_amount_inr || '0'),
      sgstInr: parseFloat(r.sgst_inr || r.sgst_amount_inr || '0'),
      igstInr: parseFloat(r.igst_inr || r.igst_amount_inr || '0'),
      taxInr: parseFloat(r.tax_inr || r.tax_amount_inr || '0'),
      totalAmountInr: parseFloat(r.total_amount_inr || '0'),
      amountPaidInr: parseFloat(r.amount_paid_inr || '0'),
      status: r.status || 'DEMO_ISSUED',
      itemizedCharges: r.itemized_charges || r.itemized_breakdown || [],
      createdAt: r.created_at,
    }));

    // 4. Fetch demo payments
    let payRes = await db.query(
      `
      SELECT * FROM public.demo_payments
      WHERE organization_id = $1
      ORDER BY created_at DESC
      LIMIT 50;
      `,
      [organizationId]
    );

    // If zero payments exist yet, seed standard sample demo payment records for immediate UI display
    if ((payRes.rowCount ?? 0) === 0) {
      await db.query(
        `
        INSERT INTO public.demo_payments (
          id, organization_id, demo_invoice_id, demo_invoice_number, amount_inr, payment_method, payment_reference, status, notes
        ) VALUES 
        ($1, $2, NULL, 'DEMO-INV-SAMPLE-01', 500.00, 'DEMO_UPI_QR', 'DEMO-REF-UPI-982341', 'DEMO_SETTLED', 'Decorative sample payment'),
        ($3, $2, NULL, 'DEMO-INV-SAMPLE-02', 250.00, 'DEMO_NETBANKING', 'DEMO-REF-HDFC-551920', 'DEMO_SETTLED', 'Decorative sample payment')
        ON CONFLICT (id) DO NOTHING;
        `,
        [
          `demo_pay_${Date.now()}_1`,
          organizationId,
          `demo_pay_${Date.now()}_2`,
        ]
      );

      payRes = await db.query(
        `
        SELECT * FROM public.demo_payments
        WHERE organization_id = $1
        ORDER BY created_at DESC;
        `,
        [organizationId]
      );
    }

    const demoPayments: DemoPayment[] = payRes.rows.map((r: any) => ({
      id: r.id,
      organizationId: r.organization_id,
      demoInvoiceId: r.demo_invoice_id,
      demoInvoiceNumber: r.demo_invoice_number,
      amountInr: parseFloat(r.amount_inr || '0'),
      paymentMethod: r.payment_method,
      paymentReference: r.payment_reference,
      status: r.status,
      notes: r.notes || '',
      createdAt: r.created_at,
    }));

    return {
      paymentGatewayStatus: 'Not Integrated',
      demoMode: true,
      demoGst,
      totalEligibleCalls: totalCalls,
      totalBillableMinutes,
      totalSubtotalInr,
      demoInvoices,
      demoPayments,
    };
  }

  /**
   * Generates a separate demo invoice completely isolated from real accounting tables.
   */
  async generateDemoInvoice(
    organizationId: string,
    options: {
      periodStart?: string;
      periodEnd?: string;
      taxRatePercent?: number;
    } = {}
  ): Promise<DemoInvoice> {
    const periodStart = options.periodStart ? new Date(options.periodStart) : new Date(Date.now() - 30 * 86400000);
    const periodEnd = options.periodEnd ? new Date(options.periodEnd) : new Date();
    const taxRate = Math.max(0, Math.min(100, Number(options.taxRatePercent) || 18.0));

    // Fetch calls in period
    const callsRes = await db.query(
      `
      SELECT id, duration_seconds, billable_duration_seconds, created_at, rate_per_minute
      FROM public.call_records
      WHERE organization_id = $1
        AND created_at >= $2
        AND created_at <= $3;
      `,
      [organizationId, periodStart.toISOString(), periodEnd.toISOString()]
    );

    let totalCalls = callsRes.rowCount ?? 0;
    let totalBillableMinutes = 0;
    let subtotalInr = 0;

    if (totalCalls > 0) {
      for (const row of callsRes.rows) {
        const sec = Number(row.billable_duration_seconds || row.duration_seconds || 0);
        const { billableMinutes, amountInr } = this.calculateCallCharge(sec, resolveCallRate(row.created_at, row.rate_per_minute));
        totalBillableMinutes += billableMinutes;
        subtotalInr += amountInr;
      }
    } else {
      // Realistic illustrative sample call volume
      totalCalls = 10;
      totalBillableMinutes = 20;
      subtotalInr = Number((20 * CUSTOMER_RATE_PER_MIN).toFixed(2));
    }

    subtotalInr = Number(subtotalInr.toFixed(2));
    const totalTaxPaise = Math.round(subtotalInr * 100 * (taxRate / 100));
    const taxInr = Number((totalTaxPaise / 100).toFixed(2));
    const halfTaxPaise = Math.round(totalTaxPaise / 2);
    const cgstInr = Number((halfTaxPaise / 100).toFixed(2));
    const sgstInr = Number(((totalTaxPaise - halfTaxPaise) / 100).toFixed(2));
    const totalAmountInr = Number((subtotalInr + taxInr).toFixed(2));

    const id = `demo_inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const invoiceNumber = `DEMO-INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const itemized = [
      {
        description: `Call Duration Charges (${totalBillableMinutes} billable minutes)`,
        units: `${totalBillableMinutes} mins`,
        amountInr: subtotalInr,
      },
    ];

    const insRes = await db.query(
      `
      INSERT INTO public.demo_invoices (
        id,
        organization_id,
        invoice_number,
        billing_period_start,
        billing_period_end,
        total_calls,
        billable_minutes,
        subtotal_inr,
        tax_rate_percent,
        cgst_inr,
        sgst_inr,
        igst_inr,
        tax_inr,
        total_amount_inr,
        amount_paid_inr,
        status,
        itemized_charges,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW())
      RETURNING *;
      `,
      [
        id,
        organizationId,
        invoiceNumber,
        periodStart.toISOString(),
        periodEnd.toISOString(),
        totalCalls,
        totalBillableMinutes,
        subtotalInr,
        taxRate,
        cgstInr,
        sgstInr,
        taxInr,
        taxInr,
        totalAmountInr,
        0,
        'DEMO_ISSUED',
        JSON.stringify(itemized),
      ]
    );

    const r = insRes.rows[0];
    return {
      id: r.id,
      organizationId: r.organization_id,
      invoiceNumber: r.invoice_number,
      periodStart: r.billing_period_start,
      periodEnd: r.billing_period_end,
      totalCalls: r.total_calls,
      billableMinutes: r.billable_minutes,
      subtotalInr: parseFloat(r.subtotal_inr),
      taxRatePercent: parseFloat(r.tax_rate_percent),
      cgstInr: parseFloat(r.cgst_inr),
      sgstInr: parseFloat(r.sgst_inr),
      igstInr: parseFloat(r.igst_inr),
      taxInr: parseFloat(r.tax_inr),
      totalAmountInr: parseFloat(r.total_amount_inr),
      amountPaidInr: parseFloat(r.amount_paid_inr),
      status: r.status,
      itemizedCharges: r.itemized_charges || [],
      createdAt: r.created_at,
    };
  }

  /**
   * Simulates a demo payment against a demo invoice.
   * Completely isolated: never affects real ledger balances or bank accounts.
   */
  async recordDemoPayment(organizationId: string, demoInvoiceId: string, amountInr: number) {
    const cleanAmount = Number(Number(amountInr || 0).toFixed(2));
    const payId = `demo_pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const ref = `DEMO-REF-${Date.now().toString().slice(-6)}`;

    return await db.transaction(async (client) => {
      // Find demo invoice
      const invRes = await client.query(
        `SELECT invoice_number, total_amount_inr, amount_paid_inr FROM public.demo_invoices WHERE id = $1 AND organization_id = $2`,
        [demoInvoiceId, organizationId]
      );

      const inv = invRes.rows[0];
      const invNumber = inv ? inv.invoice_number : null;

      const insRes = await client.query(
        `
        INSERT INTO public.demo_payments (
          id, organization_id, demo_invoice_id, demo_invoice_number, amount_inr, payment_method, payment_reference, status, notes
        ) VALUES ($1, $2, $3, $4, $5, 'DEMO_UPI_QR', $6, 'DEMO_SETTLED', 'Simulated demo payment transaction')
        RETURNING *;
        `,
        [payId, organizationId, demoInvoiceId, invNumber, cleanAmount, ref]
      );

      if (inv) {
        const newPaid = Number(Number(parseFloat(inv.amount_paid_inr || '0') + cleanAmount).toFixed(2));
        const total = parseFloat(inv.total_amount_inr || '0');
        const newStatus = newPaid >= total ? 'DEMO_PAID' : 'DEMO_PARTIALLY_PAID';

        await client.query(
          `UPDATE public.demo_invoices SET amount_paid_inr = $1, status = $2 WHERE id = $3`,
          [newPaid, newStatus, demoInvoiceId]
        );
      }

      return insRes.rows[0];
    });
  }
}

export const demoBillingService = new DemoBillingService();
