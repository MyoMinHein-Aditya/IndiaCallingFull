import { db } from '@/lib/db/db';

export interface CallingAccessCheck {
  allowed: boolean;
  reason?: string;
  creditLimit?: number;
  unbilledUsage?: number;
  overdueAmount?: number;
}

export interface PricingConfig {
  marginPerMinuteInr: number;
  billingCycle: 'WEEKLY' | 'MONTHLY';
  paymentTermsDays: number;
  gracePeriodDays: number;
  taxRatePercent: number;
  taxType: string;
}

export interface CallChargeCalculation {
  durationSeconds: number;
  billableSeconds: number;
  billableMinutes: number;
  providerCostInr: number;
  marginInr: number;
  preTaxSubtotalInr: number;
  taxInr: number;
  totalAmountInr: number;
  adminMarginRate: number;
  taxRatePercent: number;
}

export interface TaxBreakdownItem {
  taxType: string;
  ratePercent: number;
  amountInr: number;
}

export class BillingService {
  private schemaInitialized = false;

  public async ensureSchema(): Promise<void> {
    if (this.schemaInitialized) return;

    try {
      // 1. Add postpaid columns to organizations
      await db.query(`
        ALTER TABLE public.organizations 
        ADD COLUMN IF NOT EXISTS billing_mode VARCHAR(30) DEFAULT 'POSTPAID',
        ADD COLUMN IF NOT EXISTS billing_cycle VARCHAR(20) DEFAULT 'MONTHLY',
        ADD COLUMN IF NOT EXISTS credit_limit_inr NUMERIC(12, 4) DEFAULT 25000.0000,
        ADD COLUMN IF NOT EXISTS unbilled_usage_inr NUMERIC(12, 4) DEFAULT 0.0000,
        ADD COLUMN IF NOT EXISTS calling_suspended BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS suspension_reason TEXT;
      `);

      // 2. Add billing tracking columns to call_records
      await db.query(`
        ALTER TABLE public.call_records 
        ADD COLUMN IF NOT EXISTS billing_status VARCHAR(30) DEFAULT 'UNBILLED',
        ADD COLUMN IF NOT EXISTS invoice_id VARCHAR(100),
        ADD COLUMN IF NOT EXISTS cost_sync_status VARCHAR(30) DEFAULT 'PENDING',
        ADD COLUMN IF NOT EXISTS provider_cost_currency VARCHAR(10) DEFAULT 'INR',
        ADD COLUMN IF NOT EXISTS applied_margin_inr NUMERIC(10, 4) DEFAULT 0.0000,
        ADD COLUMN IF NOT EXISTS admin_margin_rate NUMERIC(10, 4) DEFAULT 0.0000;
      `);

      // 3. Create admin pricing configuration table
      await db.query(`
        CREATE TABLE IF NOT EXISTS public.billing_pricing_configs (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) REFERENCES public.organizations(id) ON DELETE CASCADE,
          margin_per_minute_inr NUMERIC(10, 4) NOT NULL DEFAULT 1.0000,
          billing_cycle VARCHAR(20) NOT NULL DEFAULT 'MONTHLY',
          payment_terms_days INT NOT NULL DEFAULT 7,
          grace_period_days INT NOT NULL DEFAULT 3,
          tax_rate_percent NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
          tax_type VARCHAR(50) NOT NULL DEFAULT 'GST_18',
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );

        CREATE UNIQUE INDEX IF NOT EXISTS idx_pricing_config_global 
        ON public.billing_pricing_configs ((1)) 
        WHERE organization_id IS NULL;

        CREATE UNIQUE INDEX IF NOT EXISTS idx_pricing_config_org 
        ON public.billing_pricing_configs (organization_id) 
        WHERE organization_id IS NOT NULL;
      `);

      // 4. Create/Upgrade invoices table
      await db.query(`
        CREATE TABLE IF NOT EXISTS public.invoices (
          id VARCHAR(100) PRIMARY KEY,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          invoice_number VARCHAR(50) UNIQUE NOT NULL,
          billing_cycle VARCHAR(20) DEFAULT 'MONTHLY',
          period_start TIMESTAMPTZ NOT NULL,
          period_end TIMESTAMPTZ NOT NULL,
          total_calls INT DEFAULT 0,
          connected_calls INT DEFAULT 0,
          billable_seconds INT DEFAULT 0,
          billable_minutes INT DEFAULT 0,
          subtotal_inr NUMERIC(12, 4) DEFAULT 0.0000,
          tax_inr NUMERIC(12, 4) DEFAULT 0.0000,
          total_amount_inr NUMERIC(12, 4) DEFAULT 0.0000,
          status VARCHAR(30) DEFAULT 'ISSUED',
          issue_date TIMESTAMPTZ DEFAULT NOW(),
          due_date TIMESTAMPTZ NOT NULL,
          paid_at TIMESTAMPTZ,
          payment_reference VARCHAR(100),
          itemized_charges JSONB DEFAULT '[]',
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );

        ALTER TABLE public.invoices
        ADD COLUMN IF NOT EXISTS provider_cost_inr NUMERIC(12, 4) DEFAULT 0.0000,
        ADD COLUMN IF NOT EXISTS margin_amount_inr NUMERIC(12, 4) DEFAULT 0.0000,
        ADD COLUMN IF NOT EXISTS amount_paid_inr NUMERIC(12, 4) DEFAULT 0.0000,
        ADD COLUMN IF NOT EXISTS outstanding_balance_inr NUMERIC(12, 4) DEFAULT 0.0000,
        ADD COLUMN IF NOT EXISTS tax_rate_percent NUMERIC(5, 2) DEFAULT 18.00,
        ADD COLUMN IF NOT EXISTS tax_breakdown JSONB DEFAULT '[]',
        ADD COLUMN IF NOT EXISTS pricing_snapshot JSONB DEFAULT '{}',
        ADD COLUMN IF NOT EXISTS grace_period_end TIMESTAMPTZ;

        CREATE INDEX IF NOT EXISTS idx_invoices_org ON public.invoices(organization_id);
        CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);
        CREATE INDEX IF NOT EXISTS idx_invoices_due ON public.invoices(due_date);
      `);

      // 5. Create invoice payments ledger
      await db.query(`
        CREATE TABLE IF NOT EXISTS public.invoice_payments (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          invoice_id VARCHAR(100) NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          amount_inr NUMERIC(12, 4) NOT NULL,
          payment_method VARCHAR(50) NOT NULL DEFAULT 'NEFT',
          payment_reference VARCHAR(100) NOT NULL,
          notes TEXT,
          recorded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
        );

        CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice ON public.invoice_payments(invoice_id);
        CREATE INDEX IF NOT EXISTS idx_invoice_payments_org ON public.invoice_payments(organization_id);
      `);

      // 6. Ensure settlement uniqueness on credit_transactions to prevent double settlement
      await db.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_tx_unique_settlement 
        ON public.credit_transactions (call_record_id, type) 
        WHERE type = 'SETTLEMENT' AND call_record_id IS NOT NULL;
      `);

      // 7. Seed global default pricing config if absent
      const globalConfigRes = await db.query(
        `SELECT id FROM public.billing_pricing_configs WHERE organization_id IS NULL LIMIT 1`
      );
      if (globalConfigRes.rowCount === 0) {
        await db.query(`
          INSERT INTO public.billing_pricing_configs (
            margin_per_minute_inr, billing_cycle, payment_terms_days,
            grace_period_days, tax_rate_percent, tax_type, is_active
          ) VALUES (1.0000, 'MONTHLY', 7, 3, 18.00, 'GST_18', TRUE)
        `);
      }

      this.schemaInitialized = true;
    } catch (err) {
      console.error('[BillingService] Schema initialization notice:', err);
    }
  }

  /**
   * Retrieves active pricing configuration for an organization.
   * Fallback hierarchy: Organization Override -> Global Default -> Fallback Constants.
   */
  public async getPricingConfig(organizationId?: string): Promise<PricingConfig> {
    await this.ensureSchema();

    if (organizationId) {
      const orgRes = await db.query(
        `SELECT margin_per_minute_inr, billing_cycle, payment_terms_days,
                grace_period_days, tax_rate_percent, tax_type
         FROM public.billing_pricing_configs
         WHERE organization_id = $1 AND is_active = TRUE
         LIMIT 1`,
        [organizationId]
      );
      if ((orgRes.rowCount ?? 0) > 0) {
        const row = orgRes.rows[0];
        return {
          marginPerMinuteInr: parseFloat(row.margin_per_minute_inr || '1.00'),
          billingCycle: row.billing_cycle === 'WEEKLY' ? 'WEEKLY' : 'MONTHLY',
          paymentTermsDays: parseInt(row.payment_terms_days || '7', 10),
          gracePeriodDays: parseInt(row.grace_period_days || '3', 10),
          taxRatePercent: parseFloat(row.tax_rate_percent || '18.00'),
          taxType: row.tax_type || 'GST_18',
        };
      }
    }

    // Global default
    const globalRes = await db.query(
      `SELECT margin_per_minute_inr, billing_cycle, payment_terms_days,
              grace_period_days, tax_rate_percent, tax_type
       FROM public.billing_pricing_configs
       WHERE organization_id IS NULL AND is_active = TRUE
       LIMIT 1`
    );

    if ((globalRes.rowCount ?? 0) > 0) {
      const row = globalRes.rows[0];
      return {
        marginPerMinuteInr: parseFloat(row.margin_per_minute_inr || '1.00'),
        billingCycle: row.billing_cycle === 'WEEKLY' ? 'WEEKLY' : 'MONTHLY',
        paymentTermsDays: parseInt(row.payment_terms_days || '7', 10),
        gracePeriodDays: parseInt(row.grace_period_days || '3', 10),
        taxRatePercent: parseFloat(row.tax_rate_percent || '18.00'),
        taxType: row.tax_type || 'GST_18',
      };
    }

    return {
      marginPerMinuteInr: 1.0000,
      billingCycle: 'MONTHLY',
      paymentTermsDays: 7,
      gracePeriodDays: 3,
      taxRatePercent: 18.00,
      taxType: 'GST_18',
    };
  }

  /**
   * Postpaid Calling Access Check
   * Under NO circumstances does ₹0 wallet balance block a call!
   * Calls are permitted as long as the organization has no OVERDUE unpaid invoices past grace period.
   */
  public async verifyCallingAccess(organizationId: string): Promise<CallingAccessCheck> {
    await this.ensureSchema();

    const orgRes = await db.query(
      `SELECT id, name, billing_mode, credit_limit_inr, unbilled_usage_inr, calling_suspended, suspension_reason 
       FROM public.organizations WHERE id = $1`,
      [organizationId]
    );

    if ((orgRes.rowCount ?? 0) === 0) {
      return { allowed: false, reason: 'Organization not found' };
    }

    const org = orgRes.rows[0];
    const creditLimit = parseFloat(org.credit_limit_inr || '25000');
    const unbilledUsage = parseFloat(org.unbilled_usage_inr || '0');

    // 1. Automatically evaluate overdue status for any invoice that has exceeded its grace period
    await db.query(
      `UPDATE public.invoices 
       SET status = 'OVERDUE', updated_at = NOW()
       WHERE organization_id = $1 
         AND status IN ('ISSUED', 'PARTIALLY_PAID')
         AND (
           (grace_period_end IS NOT NULL AND grace_period_end < NOW()) OR
           (grace_period_end IS NULL AND due_date < NOW())
         )`,
      [organizationId]
    );

    // 2. Check for overdue invoices
    const overdueRes = await db.query(
      `SELECT invoice_number, total_amount_inr, outstanding_balance_inr, due_date, grace_period_end 
       FROM public.invoices 
       WHERE organization_id = $1 AND status = 'OVERDUE'
       ORDER BY due_date ASC LIMIT 1`,
      [organizationId]
    );

    if ((overdueRes.rowCount ?? 0) > 0) {
      const inv = overdueRes.rows[0];
      const overdueBalance = parseFloat(inv.outstanding_balance_inr || inv.total_amount_inr || '0').toFixed(2);
      const dueDate = new Date(inv.due_date).toLocaleDateString('en-IN');

      // Ensure suspension flag is recorded
      if (!org.calling_suspended) {
        await db.query(
          `UPDATE public.organizations 
           SET calling_suspended = TRUE,
               suspension_reason = $1,
               updated_at = NOW()
           WHERE id = $2`,
          [`Calling access suspended: Invoice ${inv.invoice_number} (₹${overdueBalance}) is past due date (${dueDate}).`, organizationId]
        );
      }

      return {
        allowed: false,
        reason: `Calling access suspended: Invoice ${inv.invoice_number} (₹${overdueBalance}) is past due date (${dueDate}). Please settle outstanding invoice to resume calling.`,
        creditLimit,
        unbilledUsage,
        overdueAmount: parseFloat(overdueBalance),
      };
    }

    // 3. If no overdue invoices remain, un-suspend if previously suspended for overdue invoices
    if (org.calling_suspended) {
      const reasonLower = (org.suspension_reason || '').toLowerCase();
      if (
        reasonLower.includes('invoice') ||
        reasonLower.includes('overdue') ||
        reasonLower.includes('due date')
      ) {
        await db.query(
          `UPDATE public.organizations 
           SET calling_suspended = FALSE,
               suspension_reason = NULL,
               updated_at = NOW()
           WHERE id = $1`,
          [organizationId]
        );
        org.calling_suspended = false;
      } else {
        return {
          allowed: false,
          reason:
            org.suspension_reason ||
            'Calling access is currently suspended. Please contact billing support.',
          creditLimit,
          unbilledUsage,
        };
      }
    }

    // 4. Postpaid Access Granted
    return {
      allowed: true,
      creditLimit,
      unbilledUsage,
    };
  }

  /**
   * Decimal-safe call charge calculation
   * Formula:
   * Billable Minutes = ceil(durationSeconds / 60) (minimum 1 min for connected calls)
   * Provider Cost = Actual Bolna Cost
   * India Calling Margin = Billable Minutes * Admin Margin Per Minute
   * Pre-Tax Subtotal = Provider Cost + India Calling Margin
   * Tax = Pre-Tax Subtotal * Tax Rate
   * Total Amount = Pre-Tax Subtotal + Tax
   */
  public calculateCallCharge(
    arg1:
      | number
      | {
          durationSeconds: number;
          actualProviderCost?: number;
          adminMarginPerMin?: number;
          taxRatePercent?: number;
          ratePerMin?: number;
        },
    legacyRate?: number
  ): CallChargeCalculation & { chargeInr: number } {
    let durationSeconds: number;
    let actualProviderCost = 0;
    let adminMarginPerMin = 1.0;
    let taxRatePercent = 18.0;
    let ratePerMin: number | undefined;

    if (typeof arg1 === 'number') {
      durationSeconds = arg1;
      ratePerMin = legacyRate !== undefined ? legacyRate : 3.5;
    } else {
      durationSeconds = arg1.durationSeconds;
      actualProviderCost = arg1.actualProviderCost || 0;
      adminMarginPerMin = arg1.adminMarginPerMin !== undefined ? arg1.adminMarginPerMin : 1.0;
      taxRatePercent = arg1.taxRatePercent !== undefined ? arg1.taxRatePercent : 18.0;
      ratePerMin = arg1.ratePerMin;
    }

    const duration = Math.max(0, Math.floor(durationSeconds || 0));

    if (duration <= 0) {
      return {
        durationSeconds: 0,
        billableSeconds: 0,
        billableMinutes: 0,
        providerCostInr: 0,
        marginInr: 0,
        preTaxSubtotalInr: 0,
        chargeInr: 0,
        taxInr: 0,
        totalAmountInr: 0,
        adminMarginRate: adminMarginPerMin,
        taxRatePercent,
      };
    }

    // Commercial per-started-minute rounding
    // 145s -> 3 mins, 180s -> 3 mins, 181s -> 4 mins
    const billableMinutes = Math.max(1, Math.ceil(duration / 60));

    let marginInr: number;
    let providerCostInr: number;
    let preTaxSubtotalInr: number;

    if (ratePerMin !== undefined && actualProviderCost === 0) {
      // Legacy compatibility mode: if caller provided ratePerMin (e.g. ₹3.50)
      preTaxSubtotalInr = Math.round(billableMinutes * ratePerMin * 10000) / 10000;
      marginInr = Math.round(billableMinutes * adminMarginPerMin * 10000) / 10000;
      providerCostInr = Math.max(0, Math.round((preTaxSubtotalInr - marginInr) * 10000) / 10000);
    } else {
      // Locked business decision formula
      providerCostInr = Math.round(Math.max(0, actualProviderCost) * 10000) / 10000;
      marginInr = Math.round(billableMinutes * adminMarginPerMin * 10000) / 10000;
      preTaxSubtotalInr = Math.round((providerCostInr + marginInr) * 10000) / 10000;
    }

    const taxInr = Math.round((preTaxSubtotalInr * (taxRatePercent / 100)) * 100) / 100;
    const totalAmountInr = Math.round((preTaxSubtotalInr + taxInr) * 100) / 100;

    return {
      durationSeconds: duration,
      billableSeconds: duration,
      billableMinutes,
      providerCostInr,
      marginInr,
      preTaxSubtotalInr,
      chargeInr: preTaxSubtotalInr,
      taxInr,
      totalAmountInr,
      adminMarginRate: adminMarginPerMin,
      taxRatePercent,
    };
  }

  /**
   * Accumulate unbilled usage for a completed call
   */
  public async accumulateUsage(params: {
    callRecordId: string;
    organizationId: string;
    durationSeconds: number;
    actualProviderCost?: number;
    providerCostCurrency?: string;
    costSyncStatus?: 'PENDING' | 'RECONCILED' | 'FAILED' | 'EXEMPT';
    ratePerMin?: number;
  }): Promise<{ chargeInr: number; billableMinutes: number; calc: CallChargeCalculation }> {
    await this.ensureSchema();

    const {
      callRecordId,
      organizationId,
      durationSeconds,
      actualProviderCost = 0,
      providerCostCurrency = 'INR',
      costSyncStatus,
      ratePerMin,
    } = params;

    const pricing = await this.getPricingConfig(organizationId);

    const calc = this.calculateCallCharge({
      durationSeconds,
      actualProviderCost,
      adminMarginPerMin: pricing.marginPerMinuteInr,
      taxRatePercent: pricing.taxRatePercent,
      ratePerMin,
    });

    const determinedCostSyncStatus =
      costSyncStatus || (actualProviderCost > 0 ? 'RECONCILED' : 'PENDING');

    await db.transaction(async (client) => {
      // 1. Update call_record
      await client.query(
        `UPDATE public.call_records 
         SET billable_seconds = $1,
             billable_amount_inr = $2,
             provider_cost = $3,
             applied_margin_inr = $4,
             admin_margin_rate = $5,
             cost_sync_status = $6,
             provider_cost_currency = $7,
             billing_status = 'UNBILLED',
             updated_at = NOW()
         WHERE id = $8 AND organization_id = $9`,
        [
          calc.billableSeconds,
          calc.preTaxSubtotalInr,
          calc.providerCostInr,
          calc.marginInr,
          calc.adminMarginRate,
          determinedCostSyncStatus,
          providerCostCurrency,
          callRecordId,
          organizationId,
        ]
      );

      // 2. Accumulate unbilled usage in organization
      if (calc.preTaxSubtotalInr > 0) {
        await client.query(
          `UPDATE public.organizations 
           SET unbilled_usage_inr = COALESCE(unbilled_usage_inr, 0) + $1,
               updated_at = NOW()
           WHERE id = $2`,
          [calc.preTaxSubtotalInr, organizationId]
        );
      }
    });

    return {
      chargeInr: calc.preTaxSubtotalInr,
      billableMinutes: calc.billableMinutes,
      calc,
    };
  }

  /**
   * Generates a tax invoice for an organization
   */
  public async generateInvoice(params: {
    organizationId: string;
    billingCycle?: 'WEEKLY' | 'MONTHLY';
    customPeriod?: { start: Date; end: Date };
  }): Promise<{ generated: boolean; invoice?: any; message: string }> {
    await this.ensureSchema();

    const { organizationId, billingCycle } = params;
    const pricing = await this.getPricingConfig(organizationId);
    const cycle = billingCycle || pricing.billingCycle;

    // 1. Gather all unbilled call records
    const unbilledRes = await db.query(
      `SELECT id, duration_seconds, billable_seconds, billable_amount_inr,
              provider_cost, applied_margin_inr, cost_sync_status, start_time
       FROM public.call_records
       WHERE organization_id = $1 AND billing_status = 'UNBILLED'
       ORDER BY start_time ASC`,
      [organizationId]
    );

    const calls = unbilledRes.rows;
    if (calls.length === 0) {
      return {
        generated: false,
        message: 'No unbilled call usage to invoice at this time.',
      };
    }

    // Check for calls with unverified/pending provider cost
    const pendingCostCalls = calls.filter(
      (c) => c.duration_seconds > 0 && c.cost_sync_status === 'PENDING'
    );
    if (pendingCostCalls.length > 0 && process.env.STRICT_COST_RECONCILIATION === 'true') {
      return {
        generated: false,
        message: `Cannot generate final invoice: ${pendingCostCalls.length} completed call(s) have pending provider cost reconciliation.`,
      };
    }

    const totalCalls = calls.length;
    const connectedCalls = calls.filter((c) => (c.duration_seconds || 0) > 0).length;
    const billableSeconds = calls.reduce((sum, c) => sum + (c.billable_seconds || 0), 0);
    const billableMinutes = calls.reduce(
      (sum, c) => sum + (c.duration_seconds > 0 ? Math.max(1, Math.ceil(c.duration_seconds / 60)) : 0),
      0
    );

    const totalProviderCostInr = calls.reduce(
      (sum, c) => sum + parseFloat(c.provider_cost || '0'),
      0
    );
    const totalMarginInr = calls.reduce(
      (sum, c) => sum + parseFloat(c.applied_margin_inr || '0'),
      0
    );

    // Subtotal = Provider Cost + Margin
    const subtotalInr = Math.round((totalProviderCostInr + totalMarginInr) * 10000) / 10000;
    const taxRatePercent = pricing.taxRatePercent;
    const taxInr = Math.round((subtotalInr * (taxRatePercent / 100)) * 100) / 100;
    const totalAmountInr = Math.round((subtotalInr + taxInr) * 100) / 100;

    const now = new Date();
    const periodStart = params.customPeriod?.start || new Date(now.getTime() - (cycle === 'WEEKLY' ? 7 : 30) * 24 * 60 * 60 * 1000);
    const periodEnd = params.customPeriod?.end || now;

    const yearMonth = `${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}`;
    const invoiceNumber = `INV-${yearMonth}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newInvoiceId = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const dueDate = new Date(now.getTime() + pricing.paymentTermsDays * 24 * 60 * 60 * 1000);
    const gracePeriodEnd = new Date(dueDate.getTime() + pricing.gracePeriodDays * 24 * 60 * 60 * 1000);

    const taxBreakdown: TaxBreakdownItem[] = [
      {
        taxType: 'CGST (9%)',
        ratePercent: 9.0,
        amountInr: Math.round((taxInr / 2) * 100) / 100,
      },
      {
        taxType: 'SGST (9%)',
        ratePercent: 9.0,
        amountInr: Math.round((taxInr / 2) * 100) / 100,
      },
    ];

    const itemizedCharges = [
      {
        description: 'Voice AI & Carrier Telephony Execution (Actual Provider Cost)',
        units: `${billableMinutes} mins (${connectedCalls} connected calls)`,
        rateInr: null,
        amountInr: Math.round(totalProviderCostInr * 100) / 100,
      },
      {
        description: 'India Calling Voice Platform Margin & Intelligence Fee',
        units: `${billableMinutes} mins`,
        rateInr: pricing.marginPerMinuteInr,
        amountInr: Math.round(totalMarginInr * 100) / 100,
      },
    ];

    const pricingSnapshot = {
      marginPerMinuteInr: pricing.marginPerMinuteInr,
      taxRatePercent: pricing.taxRatePercent,
      taxType: pricing.taxType,
      billingCycle: cycle,
      paymentTermsDays: pricing.paymentTermsDays,
      gracePeriodDays: pricing.gracePeriodDays,
    };

    let createdInvoice: any;

    await db.transaction(async (client) => {
      // 1. Insert invoice
      const invRes = await client.query(
        `INSERT INTO public.invoices (
          id, organization_id, invoice_number, billing_cycle,
          period_start, period_end, total_calls, connected_calls,
          billable_seconds, billable_minutes, provider_cost_inr,
          margin_amount_inr, subtotal_inr, tax_rate_percent, tax_inr,
          tax_breakdown, total_amount_inr, amount_paid_inr, outstanding_balance_inr,
          status, issue_date, due_date, grace_period_end, itemized_charges,
          pricing_snapshot
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16::jsonb, $17, 0.0000, $17,
          'ISSUED', $18, $19, $20, $21::jsonb, $22::jsonb
        ) RETURNING *`,
        [
          newInvoiceId,
          organizationId,
          invoiceNumber,
          cycle,
          periodStart,
          periodEnd,
          totalCalls,
          connectedCalls,
          billableSeconds,
          billableMinutes,
          totalProviderCostInr,
          totalMarginInr,
          subtotalInr,
          taxRatePercent,
          taxInr,
          JSON.stringify(taxBreakdown),
          totalAmountInr,
          now,
          dueDate,
          gracePeriodEnd,
          JSON.stringify(itemizedCharges),
          JSON.stringify(pricingSnapshot),
        ]
      );
      createdInvoice = invRes.rows[0];

      // 2. Mark calls as INVOICED
      await client.query(
        `UPDATE public.call_records 
         SET billing_status = 'INVOICED',
             invoice_id = $1,
             updated_at = NOW()
         WHERE organization_id = $2 AND billing_status = 'UNBILLED'`,
        [newInvoiceId, organizationId]
      );

      // 3. Deduct invoiced amount from organization unbilled usage
      await client.query(
        `UPDATE public.organizations 
         SET unbilled_usage_inr = GREATEST(0, COALESCE(unbilled_usage_inr, 0) - $1),
             updated_at = NOW()
         WHERE id = $2`,
        [subtotalInr, organizationId]
      );
    });

    // Notify organization of invoice generation & payment due
    import('@/lib/services/notificationService')
      .then(({ notificationService }) => {
        notificationService.createNotification({
          organizationId,
          category: 'BILLING',
          type: 'INVOICE_GENERATED',
          title: `New Invoice Generated: ${invoiceNumber}`,
          message: `Invoice ${invoiceNumber} for ₹${totalAmountInr.toFixed(2)} has been generated. Due on ${dueDate.toISOString().split('T')[0]}.`,
          priority: 'INFO',
          link: `/dashboard/billing/invoices`,
          metadata: {
            invoiceId: newInvoiceId,
            invoiceNumber,
            totalAmountInr,
            dueDate: dueDate.toISOString(),
          },
          idempotencyKey: `invoice:${newInvoiceId}:GENERATED`,
        }).catch((err) => console.error('Invoice notification error:', err));
      })
      .catch(() => {});

    return {
      generated: true,
      invoice: createdInvoice,
      message: `Invoice ${invoiceNumber} generated successfully for ₹${totalAmountInr.toFixed(2)}.`,
    };
  }

  /**
   * Records a payment against an invoice (supports partial payments)
   */
  public async recordPayment(params: {
    invoiceId: string;
    organizationId: string;
    amount?: number;
    paymentMethod?: string;
    paymentReference?: string;
    notes?: string;
    userId?: string;
  }): Promise<{ success: boolean; invoice: any; payment: any; message: string }> {
    await this.ensureSchema();

    const {
      invoiceId,
      organizationId,
      amount,
      paymentMethod = 'NEFT',
      paymentReference,
      notes,
      userId,
    } = params;

    return await db.transaction(async (client) => {
      // 1. Fetch current invoice with row lock
      const invRes = await client.query(
        `SELECT * FROM public.invoices 
         WHERE id = $1 AND organization_id = $2
         FOR UPDATE`,
        [invoiceId, organizationId]
      );

      if ((invRes.rowCount ?? 0) === 0) {
        throw new Error('Invoice not found');
      }

      const inv = invRes.rows[0];
      const totalAmount = parseFloat(inv.total_amount_inr || '0');
      const currentPaid = parseFloat(inv.amount_paid_inr || '0');
      const currentOutstanding = parseFloat(inv.outstanding_balance_inr || (totalAmount - currentPaid).toString());

      if (currentOutstanding <= 0 && inv.status === 'PAID') {
        throw new Error('This invoice is already fully settled.');
      }

      const payAmount = amount !== undefined && amount > 0 ? Math.min(amount, currentOutstanding) : currentOutstanding;
      const newPaid = Math.round((currentPaid + payAmount) * 100) / 100;
      const newOutstanding = Math.max(0, Math.round((totalAmount - newPaid) * 100) / 100);
      const newStatus = newOutstanding <= 0 ? 'PAID' : 'PARTIALLY_PAID';

      const ref = paymentReference || `PAY-${Date.now().toString().slice(-8)}`;

      // 2. Record payment in invoice_payments
      const payRes = await client.query(
        `INSERT INTO public.invoice_payments (
          invoice_id, organization_id, amount_inr, payment_method,
          payment_reference, notes, recorded_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [invoiceId, organizationId, payAmount, paymentMethod, ref, notes || null, userId || null]
      );

      // 3. Update invoice
      const updatedInvRes = await client.query(
        `UPDATE public.invoices 
         SET amount_paid_inr = $1,
             outstanding_balance_inr = $2,
             status = $3,
             paid_at = $4,
             payment_reference = $5,
             updated_at = NOW()
         WHERE id = $6
         RETURNING *`,
        [
          newPaid,
          newOutstanding,
          newStatus,
          newStatus === 'PAID' ? new Date() : inv.paid_at,
          ref,
          invoiceId,
        ]
      );

      // 4. Check if any remaining invoices are OVERDUE
      const overdueCheck = await client.query(
        `SELECT id FROM public.invoices WHERE organization_id = $1 AND status = 'OVERDUE'`,
        [organizationId]
      );

      // If no overdue invoices remain, un-suspend calling access immediately
      if ((overdueCheck.rowCount ?? 0) === 0) {
        await client.query(
          `UPDATE public.organizations 
           SET calling_suspended = FALSE,
               suspension_reason = NULL,
               updated_at = NOW()
           WHERE id = $1`,
          [organizationId]
        );
      }

      // Notify payment receipt
      import('@/lib/services/notificationService')
        .then(({ notificationService }) => {
          notificationService.createNotification({
            organizationId,
            userId,
            category: 'BILLING',
            type: 'PAYMENT_SUCCESS',
            title: `Payment Received: ₹${payAmount.toFixed(2)}`,
            message: `Payment applied to Invoice ${inv.invoice_number}. Status: ${newStatus}.`,
            priority: 'SUCCESS',
            link: `/dashboard/billing/invoices`,
            metadata: {
              invoiceId,
              amount: payAmount,
              reference: paymentReference || 'N/A',
              status: newStatus,
            },
          }).catch((err) => console.error('Payment notification error:', err));
        })
        .catch(() => {});

      return {
        success: true,
        invoice: updatedInvRes.rows[0],
        payment: payRes.rows[0],
        message: newStatus === 'PAID'
          ? `Invoice ${inv.invoice_number} fully paid (₹${payAmount.toFixed(2)}). Calling access active.`
          : `Partial payment of ₹${payAmount.toFixed(2)} recorded for Invoice ${inv.invoice_number}. Remaining due: ₹${newOutstanding.toFixed(2)}.`,
      };
    });
  }

  /**
   * Fetches customer-facing billing overview metrics
   */
  public async getBillingOverview(organizationId: string) {
    await this.ensureSchema();

    const [orgRes, usageRes, invoicesRes, paymentsRes] = await Promise.all([
      db.query(
        `SELECT id, name, telephony_rate_per_min, balance_inr, 
                COALESCE(unbilled_usage_inr, 0) as unbilled_usage_inr,
                COALESCE(credit_limit_inr, 25000.00) as credit_limit_inr,
                COALESCE(billing_mode, 'POSTPAID') as billing_mode,
                COALESCE(billing_cycle, 'MONTHLY') as billing_cycle,
                COALESCE(calling_suspended, FALSE) as calling_suspended,
                suspension_reason
         FROM public.organizations
         WHERE id = $1`,
        [organizationId]
      ),
      db.query(
        `SELECT
           COUNT(*)::int as total_calls,
           COALESCE(SUM(duration_seconds), 0)::int as total_seconds,
           COALESCE(SUM(billable_seconds), 0)::int as billable_seconds,
           COALESCE(SUM(billable_amount_inr), 0)::numeric as total_spent_inr,
           COALESCE(SUM(CASE WHEN billing_status = 'UNBILLED' THEN billable_amount_inr ELSE 0 END), 0)::numeric as unbilled_spent_inr,
           COALESCE(SUM(CASE WHEN billing_status = 'UNBILLED' THEN billable_seconds ELSE 0 END), 0)::int as unbilled_seconds,
           COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END), 0)::int as completed_calls
         FROM public.call_records
         WHERE organization_id = $1`,
        [organizationId]
      ),
      db.query(
        `SELECT id, invoice_number, total_amount_inr, amount_paid_inr,
                outstanding_balance_inr, status, due_date, grace_period_end
         FROM public.invoices
         WHERE organization_id = $1
         ORDER BY due_date ASC`,
        [organizationId]
      ),
      db.query(
        `SELECT id, amount_inr, payment_reference, created_at
         FROM public.invoice_payments
         WHERE organization_id = $1
         ORDER BY created_at DESC LIMIT 1`,
        [organizationId]
      ),
    ]);

    if ((orgRes.rowCount ?? 0) === 0) {
      throw new Error('Organization not found');
    }

    const org = orgRes.rows[0];
    const usage = usageRes.rows[0] || {};
    const invoices = invoicesRes.rows;
    const lastPayment = paymentsRes.rows[0] || null;

    const totalMinutes = Math.ceil(parseInt(usage.billable_seconds || '0', 10) / 60);
    const unbilledMinutes = Math.ceil(parseInt(usage.unbilled_seconds || '0', 10) / 60);
    const unbilledUsage = parseFloat(usage.unbilled_spent_inr || org.unbilled_usage_inr || '0');

    // Calculate total outstanding balance across unpaid invoices
    const unpaidInvoices = invoices.filter((i) => i.status !== 'PAID' && i.status !== 'VOID');
    const outstandingAmount = unpaidInvoices.reduce(
      (sum, i) => sum + parseFloat(i.outstanding_balance_inr || i.total_amount_inr || '0'),
      0
    );

    const overdueInvoices = invoices.filter((i) => i.status === 'OVERDUE');
    const overdueAmount = overdueInvoices.reduce(
      (sum, i) => sum + parseFloat(i.outstanding_balance_inr || i.total_amount_inr || '0'),
      0
    );

    // Next due date
    const nextDueInvoice = unpaidInvoices[0];
    const nextDueDate = nextDueInvoice ? nextDueInvoice.due_date : null;

    let paymentStatus: 'UP_TO_DATE' | 'DUE_SOON' | 'OVERDUE' = 'UP_TO_DATE';
    if (overdueInvoices.length > 0 || org.calling_suspended) {
      paymentStatus = 'OVERDUE';
    } else if (nextDueInvoice) {
      const msUntilDue = new Date(nextDueInvoice.due_date).getTime() - Date.now();
      if (msUntilDue <= 3 * 24 * 60 * 60 * 1000) {
        paymentStatus = 'DUE_SOON';
      }
    }

    const now = new Date();
    const cycleStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const cycleEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

    return {
      success: true,
      billingMode: org.billing_mode,
      billingCycle: org.billing_cycle,
      telephonyRatePerMin: parseFloat(org.telephony_rate_per_min || '3.50'),
      currentPeriodUsage: unbilledUsage,
      currentPeriodMinutes: unbilledMinutes,
      unbilledUsage,
      unbilledMinutes,
      creditLimit: parseFloat(org.credit_limit_inr || '25000'),
      outstandingAmount: Math.round(outstandingAmount * 100) / 100,
      overdueAmount: Math.round(overdueAmount * 100) / 100,
      nextDueDate,
      paymentStatus,
      callingSuspended: org.calling_suspended,
      suspensionReason: org.suspension_reason,
      totalSpent: parseFloat(usage.total_spent_inr || '0'),
      totalCalls: usage.total_calls || 0,
      completedCalls: usage.completed_calls || 0,
      totalBillableMinutes: totalMinutes,
      cycleStart,
      cycleEnd,
      lastPayment: lastPayment
        ? {
            amountInr: parseFloat(lastPayment.amount_inr),
            reference: lastPayment.payment_reference,
            date: lastPayment.created_at,
          }
        : null,
      taxBreakdown: [
        { name: 'CGST', rate: '9%' },
        { name: 'SGST', rate: '9%' },
      ],
      balance: parseFloat(org.balance_inr || '0'),
    };
  }

  /**
   * Fetches call-wise usage history sanitized for customer display
   * Never leaks wholesale provider costs or internal margins!
   */
  public async getCallWiseUsage(organizationId: string, options: { limit?: number; offset?: number } = {}) {
    await this.ensureSchema();

    const limit = Math.min(options.limit || 50, 200);
    const offset = Math.max(options.offset || 0, 0);

    const [callsRes, totalsRes] = await Promise.all([
      db.query(
        `SELECT cr.id, cr.start_time, cr.recipient_phone, cr.duration_seconds,
                cr.billable_seconds, cr.billable_amount_inr, cr.status,
                cr.billing_status, cr.invoice_id, a.name as agent_name
         FROM public.call_records cr
         LEFT JOIN public.agents a ON cr.agent_id = a.id
         WHERE cr.organization_id = $1
         ORDER BY cr.start_time DESC NULLS LAST, cr.created_at DESC
         LIMIT $2 OFFSET $3`,
        [organizationId, limit, offset]
      ),
      db.query(
        `SELECT COUNT(*)::int as total_calls,
                COALESCE(SUM(duration_seconds), 0)::int as total_seconds,
                COALESCE(SUM(billable_seconds), 0)::int as billable_seconds,
                COALESCE(SUM(billable_amount_inr), 0)::numeric as total_amount
         FROM public.call_records
         WHERE organization_id = $1`,
        [organizationId]
      ),
    ]);

    const totalSeconds = parseInt(totalsRes.rows[0]?.total_seconds || '0', 10);
    const billableSeconds = parseInt(totalsRes.rows[0]?.billable_seconds || '0', 10);
    const totalMinutes = Math.ceil(billableSeconds / 60);
    const totalExpenditure = parseFloat(totalsRes.rows[0]?.total_amount || '0');

    const calls = callsRes.rows.map((row) => {
      const dur = row.duration_seconds || 0;
      const mins = dur > 0 ? Math.max(1, Math.ceil(dur / 60)) : 0;
      // Mask phone for customer privacy
      const phone = String(row.recipient_phone || '');
      const maskedPhone =
        phone.length >= 10
          ? `${phone.slice(0, phone.length - 8)} XXXXXX${phone.slice(-2)}`
          : phone;

      return {
        id: row.id,
        startTime: row.start_time,
        recipientPhone: maskedPhone,
        agentName: row.agent_name || 'AI Voice Agent',
        durationSeconds: dur,
        billableSeconds: row.billable_seconds || dur,
        billableMinutes: mins,
        billableAmountInr: parseFloat(row.billable_amount_inr || '0'),
        status: row.status,
        billingStatus: row.billing_status || 'UNBILLED',
        invoiceId: row.invoice_id,
      };
    });

    return {
      success: true,
      totalCalls: totalsRes.rows[0]?.total_calls || 0,
      totalSeconds,
      totalBillableSeconds: billableSeconds,
      totalBillableMinutes: totalMinutes,
      totalExpenditure: Math.round(totalExpenditure * 100) / 100,
      calls,
    };
  }
}

export const billingService = new BillingService();
export default billingService;
