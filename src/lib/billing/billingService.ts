import { db } from '@/lib/db/db';
import { CUSTOMER_RATE_PER_MIN, PREVIOUS_RATE_PER_MIN, RATE_5_EFFECTIVE_DATE, resolveCallRate } from '@/lib/billing/rates';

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

export const SUPPORT_CATEGORIES = {
  QUICK_SETUP: {
    key: 'QUICK_SETUP',
    name: 'Quick Setup Support',
    chargeInr: 500.00,
  },
  STANDARD: {
    key: 'STANDARD',
    name: 'Standard Support',
    chargeInr: 1500.00,
  },
  SPECIAL: {
    key: 'SPECIAL',
    name: 'Special Support',
    chargeInr: 3000.00,
  },
} as const;

export type SupportCategoryKey = keyof typeof SUPPORT_CATEGORIES;

export function resolveSupportCharge(category?: string | null): { name: string; chargeInr: number; category: string } | null {
  if (!category) return null;
  const upper = String(category).trim().toUpperCase();
  if (upper === 'QUICK_SETUP' || upper === 'QUICK SETUP' || upper === 'QUICK SETUP SUPPORT' || upper === 'QUICK_SETUP_SUPPORT') {
    return { name: SUPPORT_CATEGORIES.QUICK_SETUP.name, chargeInr: SUPPORT_CATEGORIES.QUICK_SETUP.chargeInr, category: 'QUICK_SETUP' };
  }
  if (upper === 'STANDARD' || upper === 'STANDARD SUPPORT' || upper === 'STANDARD_SUPPORT') {
    return { name: SUPPORT_CATEGORIES.STANDARD.name, chargeInr: SUPPORT_CATEGORIES.STANDARD.chargeInr, category: 'STANDARD' };
  }
  if (upper === 'SPECIAL' || upper === 'SPECIAL SUPPORT' || upper === 'SPECIAL_SUPPORT') {
    return { name: SUPPORT_CATEGORIES.SPECIAL.name, chargeInr: SUPPORT_CATEGORIES.SPECIAL.chargeInr, category: 'SPECIAL' };
  }
  return null;
}

export const SUPPORT_PACKAGES = {
  QUICK_SETUP: {
    category: 'QUICK_SETUP',
    name: 'Quick Setup Support',
    description: 'Quick Setup Support (Initial configuration & onboarding)',
    amountInr: 500.00,
  },
  STANDARD: {
    category: 'STANDARD',
    name: 'Standard Support',
    description: 'Standard Support (Managed Prompt Engineering & Agent Tuning)',
    amountInr: 1500.00,
  },
  SPECIAL: {
    category: 'SPECIAL',
    name: 'Special Support',
    description: 'Special Support (Full Custom Voice Workflow & Architecture)',
    amountInr: 3000.00,
  },
} as const;

export type SupportPackageKey = keyof typeof SUPPORT_PACKAGES;

/**
 * Authoritative Canonical Call Billing Calculation:
 * billable_minutes = MAX(1, CEIL(billing_duration_seconds / 60))
 * call_usage_amount = billable_minutes * applicable_rate
 */
export function calculateBillableCallUsage(
  durationSeconds: number,
  applicableRate: number = CUSTOMER_RATE_PER_MIN
): {
  durationSeconds: number;
  billableMinutes: number;
  applicableRate: number;
  callUsageAmountInr: number;
} {
  const duration = Math.max(0, Math.floor(durationSeconds || 0));
  if (duration <= 0) {
    return {
      durationSeconds: 0,
      billableMinutes: 0,
      applicableRate,
      callUsageAmountInr: 0,
    };
  }
  const billableMinutes = Math.max(1, Math.ceil(duration / 60));
  const callUsageAmountInr = Number((billableMinutes * applicableRate).toFixed(2));
  return {
    durationSeconds: duration,
    billableMinutes,
    applicableRate,
    callUsageAmountInr,
  };
}

export interface FinalizeBillingResult {
  settled: boolean;
  isDuplicate: boolean;
  billableDurationSeconds: number;
  billableMinutes: number;
  customerChargeInr: number;
  amountPaise: number;
  providerCostInr: number;
  providerCostPaise: number;
  discrepancySeconds: number;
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
        ADD COLUMN IF NOT EXISTS suspension_reason TEXT,
        ADD COLUMN IF NOT EXISTS telephony_rate_per_min NUMERIC(10, 2) NOT NULL DEFAULT ${CUSTOMER_RATE_PER_MIN},
        ADD COLUMN IF NOT EXISTS support_category VARCHAR(50),
        ADD COLUMN IF NOT EXISTS support_charge_inr NUMERIC(10, 2) DEFAULT 0.00;

        ALTER TABLE public.organizations ALTER COLUMN telephony_rate_per_min SET DEFAULT ${CUSTOMER_RATE_PER_MIN};

        -- Billing charges one platform rate, so move workspaces still showing the previous one
        UPDATE public.organizations SET telephony_rate_per_min = ${CUSTOMER_RATE_PER_MIN}
        WHERE telephony_rate_per_min = ${PREVIOUS_RATE_PER_MIN};
      `);

      // 2. Add billing tracking columns to call_records
      await db.query(`
        ALTER TABLE public.call_records 
        ADD COLUMN IF NOT EXISTS billing_status VARCHAR(30) DEFAULT 'UNBILLED',
        ADD COLUMN IF NOT EXISTS invoice_id VARCHAR(100),
        ADD COLUMN IF NOT EXISTS cost_sync_status VARCHAR(30) DEFAULT 'PENDING',
        ADD COLUMN IF NOT EXISTS provider_cost_currency VARCHAR(10) DEFAULT 'INR',
        ADD COLUMN IF NOT EXISTS applied_margin_inr NUMERIC(10, 4) DEFAULT 0.0000,
        ADD COLUMN IF NOT EXISTS admin_margin_rate NUMERIC(10, 4) DEFAULT 0.0000,
        ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS campaign_started_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS dispatch_requested_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS provider_request_started_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS dispatch_accepted_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS provider_execution_id VARCHAR(100),
        ADD COLUMN IF NOT EXISTS call_started_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS call_ended_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS transcript_available_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS transcript_received_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS billing_stopped_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS billing_duration_seconds INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS actual_call_duration_seconds INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS billable_duration_seconds INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS billable_minutes INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT ${CUSTOMER_RATE_PER_MIN},
        ADD COLUMN IF NOT EXISTS call_charge_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS customer_charge_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS call_usage_fee_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS processing_fee_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS tax_amount_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS gross_margin_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS provider_cost_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS bolna_duration_seconds INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS duration_discrepancy_seconds INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS billing_finalized_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS total_customer_charge_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS tax_breakdown JSONB,
        ADD COLUMN IF NOT EXISTS pricing_breakdown JSONB,
        ADD COLUMN IF NOT EXISTS provider_cost_status VARCHAR(30);

        ALTER TABLE public.call_records ALTER COLUMN rate_per_minute SET DEFAULT ${CUSTOMER_RATE_PER_MIN};

        CREATE TABLE IF NOT EXISTS public.billing_ledger (
          id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
          organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
          user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
          call_id VARCHAR(100) REFERENCES public.call_records(id) ON DELETE SET NULL,
          provider VARCHAR(50) NOT NULL DEFAULT 'bolna',
          provider_execution_id VARCHAR(100) UNIQUE,
          transaction_type VARCHAR(50) NOT NULL DEFAULT 'CALL_USAGE',
          call_type VARCHAR(50) DEFAULT 'OUTBOUND',
          dispatch_accepted_at TIMESTAMPTZ,
          billing_stopped_at TIMESTAMPTZ,
          billable_duration_seconds INT NOT NULL DEFAULT 0,
          billable_minutes INT NOT NULL DEFAULT 0,
          rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT ${CUSTOMER_RATE_PER_MIN},
          amount_paise INT NOT NULL DEFAULT 0,
          amount_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
          call_charge_paise INT NOT NULL DEFAULT 0,
          reversal_reference_id VARCHAR(100),
          provider_cost_paise INT NOT NULL DEFAULT 0,
          provider_cost_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
          currency VARCHAR(10) NOT NULL DEFAULT 'INR',
          idempotency_key VARCHAR(100) UNIQUE,
          description TEXT,
          metadata JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
          billing_finalized_at TIMESTAMPTZ DEFAULT timezone('utc', now())
        );

        ALTER TABLE public.billing_ledger 
        ADD COLUMN IF NOT EXISTS invoice_id VARCHAR(100),
        ADD COLUMN IF NOT EXISTS billing_status VARCHAR(30) DEFAULT 'UNBILLED',
        ADD COLUMN IF NOT EXISTS reversal_reference_id VARCHAR(100),
        ADD COLUMN IF NOT EXISTS call_charge_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS provider_cost_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS provider_cost_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
        ADD COLUMN IF NOT EXISTS billing_finalized_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
        ADD COLUMN IF NOT EXISTS processing_fee_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS call_usage_fee_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS tax_amount_paise INT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS gross_margin_paise INT NOT NULL DEFAULT 0;

        ALTER TABLE public.billing_ledger ALTER COLUMN rate_per_minute SET DEFAULT ${CUSTOMER_RATE_PER_MIN};

        CREATE INDEX IF NOT EXISTS idx_billing_ledger_org ON public.billing_ledger(organization_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_billing_ledger_exec ON public.billing_ledger(provider_execution_id);
        CREATE INDEX IF NOT EXISTS idx_billing_ledger_call ON public.billing_ledger(call_id);
        CREATE INDEX IF NOT EXISTS idx_billing_ledger_user ON public.billing_ledger(user_id);
        CREATE INDEX IF NOT EXISTS idx_billing_ledger_reversal ON public.billing_ledger(reversal_reference_id);
        CREATE INDEX IF NOT EXISTS idx_billing_ledger_invoice ON public.billing_ledger(invoice_id);
      `);

      // 2b. Unbilled calls stamped with the old column default after the ₹5 change are billed at ₹5
      await db.query(`
        UPDATE public.call_records
        SET rate_per_minute = ${PREVIOUS_RATE_PER_MIN},
            billable_amount_inr = GREATEST(1, billable_minutes) * ${PREVIOUS_RATE_PER_MIN},
            call_charge_paise = GREATEST(1, billable_minutes) * ${PREVIOUS_RATE_PER_MIN * 100},
            customer_charge_paise = GREATEST(1, billable_minutes) * ${PREVIOUS_RATE_PER_MIN * 100},
            call_usage_fee_paise = GREATEST(1, billable_minutes) * ${PREVIOUS_RATE_PER_MIN * 100}
        WHERE billing_status = 'UNBILLED'
          AND created_at >= $1
          AND rate_per_minute < ${PREVIOUS_RATE_PER_MIN};
      `, [RATE_5_EFFECTIVE_DATE]);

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

        -- Tax and processing-fee settings read when a call is billed
        ALTER TABLE public.billing_pricing_configs
        ADD COLUMN IF NOT EXISTS processing_pricing_type VARCHAR(30),
        ADD COLUMN IF NOT EXISTS processing_fee_inr NUMERIC(10, 4),
        ADD COLUMN IF NOT EXISTS tax_configured BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS cgst_rate_percent NUMERIC(5, 2),
        ADD COLUMN IF NOT EXISTS sgst_rate_percent NUMERIC(5, 2),
        ADD COLUMN IF NOT EXISTS igst_rate_percent NUMERIC(5, 2),
        ADD COLUMN IF NOT EXISTS tax_mode VARCHAR(30),
        ADD COLUMN IF NOT EXISTS gstin VARCHAR(20);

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
      `SELECT id, name, is_active, billing_mode, credit_limit_inr, unbilled_usage_inr, calling_suspended, suspension_reason 
       FROM public.organizations WHERE id = $1`,
      [organizationId]
    );

    if ((orgRes.rowCount ?? 0) === 0) {
      return { allowed: false, reason: 'Organization not found' };
    }

    const org = orgRes.rows[0];
    if (org.is_active === false) {
      return { allowed: false, reason: 'Organization is currently deactivated by platform administration.' };
    }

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
   * Provider Cost = Actual voice engine Cost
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
      ratePerMin = legacyRate !== undefined ? legacyRate : CUSTOMER_RATE_PER_MIN;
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

    // Commercial per-started-minute rounding (1-minute ceiling)
    // 8s, 35s and 60s bill as 1 minute; 61s and 120s as 2; 180s as 3
    const billableMinutes = Math.max(1, Math.ceil(duration / 60));
    const effectiveRate = ratePerMin !== undefined ? ratePerMin : CUSTOMER_RATE_PER_MIN;
    const ratePaise = Math.round(effectiveRate * 100);
    const chargePaise = billableMinutes * ratePaise;
    const preTaxSubtotalInr = Number((chargePaise / 100).toFixed(2));

    const providerCostInr = Math.round(Math.max(0, actualProviderCost) * 100) / 100;
    const marginInr = Math.max(0, Number((preTaxSubtotalInr - providerCostInr).toFixed(2)));
    const taxInr = taxRatePercent > 0 ? Number((preTaxSubtotalInr * (taxRatePercent / 100)).toFixed(2)) : 0;
    const totalAmountInr = Number((preTaxSubtotalInr + taxInr).toFixed(2));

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
   * Generates a tax invoice for an organization from finalized, verified billing records.
   * Billed per started minute at the rate stored on each call.
   * Preserves historical rate (₹3.50) for calls finalized or created prior to effective change.
   * Itemizes: Voice AI Telephony Usage, Support/Setup charges (Quick Setup/Standard/Special), GST (18%), and call details.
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

    // 1. Gather all finalized unbilled call records
    const unbilledCallsRes = await db.query(
      `SELECT id, duration_seconds, billable_seconds, billable_amount_inr,
              provider_cost, applied_margin_inr, cost_sync_status, start_time,
              status, recipient_phone, provider_execution_id, bolna_execution_id,
              billing_duration_seconds, actual_call_duration_seconds, billable_minutes,
              call_charge_paise, customer_charge_paise, rate_per_minute, created_at
       FROM public.call_records
       WHERE organization_id = $1 AND billing_status = 'UNBILLED'
       ORDER BY start_time ASC NULLS LAST, created_at ASC`,
      [organizationId]
    );
    const calls = unbilledCallsRes.rows;

    // 2. Gather unbilled ledger entries (support, setup, platform fees)
    const unbilledLedgerRes = await db.query(
      `SELECT id, transaction_type, amount_inr, amount_paise, description, metadata
       FROM public.billing_ledger
       WHERE organization_id = $1
         AND transaction_type IN ('USAGE_CHARGE', 'SUPPORT_CHARGE', 'PLATFORM_FEE')
         AND (billing_status = 'UNBILLED' OR billing_status IS NULL)
         AND invoice_id IS NULL
       ORDER BY created_at ASC`,
      [organizationId]
    );
    const unbilledLedgerItems = unbilledLedgerRes.rows;

    // 3. Fetch organization support category & charges
    const orgRes = await db.query(
      `SELECT id, name, legal_name, support_category, support_charge_inr, unbilled_usage_inr
       FROM public.organizations WHERE id = $1`,
      [organizationId]
    );
    const org = orgRes.rows[0];

    // 4. Resolve applicable support charge
    let supportLineItem: { description: string; units: string; rateInr: number; rate: number; amountInr: number; amount: number; ledgerId?: string; isDirectConfig?: boolean } | null = null;

    const ledgerSupportItem = unbilledLedgerItems.find(
      (item) => item.transaction_type === 'SUPPORT_CHARGE' ||
                (item.transaction_type === 'USAGE_CHARGE' && (item.description || '').toLowerCase().includes('support'))
    );

    if (ledgerSupportItem) {
      const amt = parseFloat(ledgerSupportItem.amount_inr || '0');
      supportLineItem = {
        description: ledgerSupportItem.description || 'Managed Configuration Support',
        units: '1 setup',
        rateInr: amt,
        rate: amt,
        amountInr: amt,
        amount: amt,
        ledgerId: ledgerSupportItem.id,
      };
    } else if (org?.support_category) {
      // Check if this organization's support category has already been invoiced
      const priorSupportInv = await db.query(
        `SELECT id FROM public.invoices 
         WHERE organization_id = $1 
           AND (itemized_charges::text ILIKE '%Quick Setup%' 
                OR itemized_charges::text ILIKE '%Standard Support%' 
                OR itemized_charges::text ILIKE '%Special Support%')
         LIMIT 1`,
        [organizationId]
      );
      if ((priorSupportInv.rowCount ?? 0) === 0) {
        const resolved = resolveSupportCharge(org.support_category);
        if (resolved && resolved.chargeInr > 0) {
          supportLineItem = {
            description: resolved.name,
            units: '1 setup',
            rateInr: resolved.chargeInr,
            rate: resolved.chargeInr,
            amountInr: resolved.chargeInr,
            amount: resolved.chargeInr,
            isDirectConfig: true,
          };
        }
      }
    }

    if (calls.length === 0 && !supportLineItem && unbilledLedgerItems.length === 0) {
      return {
        generated: false,
        message: 'No unbilled call usage or support charges to invoice at this time.',
      };
    }

    const totalCalls = calls.length;
    const noAnswerCalls = calls.filter((c) => (c.status || '').toUpperCase() === 'NO_ANSWER').length;
    const connectedCalls = calls.filter((c) => (c.status || '').toUpperCase() === 'COMPLETED').length;
    let totalDurationSeconds = 0;
    let totalBillableSeconds = 0;
    let totalBillableMinutes = 0;
    let totalCallUsagePaise = 0;

    for (const c of calls) {
      const durSec = parseInt(c.billing_duration_seconds || c.duration_seconds || '0', 10);
      totalDurationSeconds += durSec;
      const mins = c.billable_minutes && c.billable_minutes > 0
        ? parseInt(c.billable_minutes, 10)
        : (durSec > 0 ? Math.max(1, Math.ceil(durSec / 60)) : (['COMPLETED', 'BUSY', 'NO_ANSWER'].includes((c.status || '').toUpperCase()) ? 1 : 0));
      totalBillableMinutes += mins;
      totalBillableSeconds += (c.billable_seconds || mins * 60);

      const rate = resolveCallRate(c.created_at, c.rate_per_minute);
      const ratePaise = Math.round(rate * 100);
      totalCallUsagePaise += mins * ratePaise;
    }

    const callUsageInr = Number((totalCallUsagePaise / 100).toFixed(2));
    const supportChargesInr = supportLineItem ? supportLineItem.amountInr : 0;
    const subtotalInr = Number((callUsageInr + supportChargesInr).toFixed(2));

    const taxRatePercent = pricing.taxRatePercent || 18.00;
    const taxInr = taxRatePercent > 0 ? Number((subtotalInr * (taxRatePercent / 100)).toFixed(2)) : 0;
    const totalAmountInr = Number((subtotalInr + taxInr).toFixed(2));

    const totalProviderCostInr = calls.reduce(
      (sum, c) => sum + parseFloat(c.provider_cost || '0'),
      0
    );
    const totalMarginInr = Math.max(0, Number((callUsageInr - totalProviderCostInr).toFixed(2)));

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

    const itemizedCharges: any[] = [];
    if (calls.length > 0) {
      itemizedCharges.push({
        description: 'Voice AI Telephony Usage',
        units: `${totalBillableMinutes} billable mins (${totalCalls} accepted calls${noAnswerCalls > 0 ? `, ${noAnswerCalls} no-answer attempts` : ''})`,
        rateInr: Number((callUsageInr / Math.max(1, totalBillableMinutes)).toFixed(2)),
        rate: Number((callUsageInr / Math.max(1, totalBillableMinutes)).toFixed(2)),
        amountInr: callUsageInr,
        amount: callUsageInr,
        quantity: totalBillableMinutes,
      });
    }

    if (supportLineItem) {
      itemizedCharges.push({
        description: supportLineItem.description,
        units: supportLineItem.units,
        rateInr: supportLineItem.rateInr,
        rate: supportLineItem.rate,
        amountInr: supportLineItem.amountInr,
        amount: supportLineItem.amount,
        quantity: 1,
      });
    }

    // Append call drill-down items
    for (const c of calls) {
      const dur = c.billing_duration_seconds || c.duration_seconds || 0;
      const mins = c.billable_minutes && c.billable_minutes > 0
        ? c.billable_minutes
        : (dur > 0 ? Math.max(1, Math.ceil(dur / 60)) : (['COMPLETED', 'BUSY', 'NO_ANSWER'].includes((c.status || '').toUpperCase()) ? 1 : 0));
      const rate = resolveCallRate(c.created_at, c.rate_per_minute);
      const amt = Number(((mins * Math.round(rate * 100)) / 100).toFixed(2));
      itemizedCharges.push({
        callId: c.id,
        executionId: c.provider_execution_id || c.bolna_execution_id,
        recipientPhone: c.recipient_phone,
        status: c.status,
        durationSeconds: dur,
        billableMinutes: mins,
        rateInr: rate,
        rate,
        amountInr: amt,
        amount: amt,
      });
    }

    const pricingSnapshot = {
      marginPerMinuteInr: pricing.marginPerMinuteInr,
      taxRatePercent: pricing.taxRatePercent,
      taxType: pricing.taxType,
      billingCycle: cycle,
      paymentTermsDays: pricing.paymentTermsDays,
      gracePeriodDays: pricing.gracePeriodDays,
      ratePerMinute: calls.length > 0 ? Number((callUsageInr / Math.max(1, totalBillableMinutes)).toFixed(2)) : CUSTOMER_RATE_PER_MIN,
      acceptedCallCount: totalCalls,
      noAnswerCallCount: noAnswerCalls,
      connectedCallCount: connectedCalls,
      billableDurationSeconds: totalDurationSeconds,
      billableMinutes: totalBillableMinutes,
      supportCategory: org?.support_category || null,
      supportChargeInr: supportChargesInr,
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
          totalBillableSeconds,
          totalBillableMinutes,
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
      if (calls.length > 0) {
        await client.query(
          `UPDATE public.call_records 
           SET billing_status = 'INVOICED',
               invoice_id = $1,
               updated_at = NOW()
           WHERE organization_id = $2 AND billing_status = 'UNBILLED'`,
          [newInvoiceId, organizationId]
        );
      }

      // 3. Mark unbilled ledger entries as INVOICED
      await client.query(
        `UPDATE public.billing_ledger
         SET billing_status = 'INVOICED',
             invoice_id = $1
         WHERE organization_id = $2
           AND transaction_type IN ('USAGE_CHARGE', 'SUPPORT_CHARGE', 'PLATFORM_FEE')
           AND (billing_status = 'UNBILLED' OR billing_status IS NULL)
           AND invoice_id IS NULL`,
        [newInvoiceId, organizationId]
      );

      // 4. If support charge came directly from organization config (not previously in ledger), insert invoiced ledger entry
      if (supportLineItem && supportLineItem.isDirectConfig) {
        await client.query(
          `INSERT INTO public.billing_ledger (
             organization_id, transaction_type, amount_inr, amount_paise,
             billing_status, invoice_id, description, currency, idempotency_key,
             created_at, billing_finalized_at
           ) VALUES (
             $1, 'SUPPORT_CHARGE', $2, $3,
             'INVOICED', $4, $5, 'INR', $6,
             NOW(), NOW()
           ) ON CONFLICT DO NOTHING`,
          [
            organizationId,
            supportChargesInr,
            Math.round(supportChargesInr * 100),
            newInvoiceId,
            supportLineItem.description,
            `support_${newInvoiceId}`,
          ]
        );
      }

      // 5. Deduct invoiced amount from organization unbilled usage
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

    const [orgRes, usageRes, invoicesRes, paymentsRes, ledgerRes, callCountsRes, unbilledCallsRes, unbilledSupportRes] = await Promise.all([
      db.query(
        `SELECT id, name, telephony_rate_per_min, balance_inr, 
                COALESCE(unbilled_usage_inr, 0) as unbilled_usage_inr,
                COALESCE(credit_limit_inr, 25000.00) as credit_limit_inr,
                COALESCE(billing_mode, 'POSTPAID') as billing_mode,
                COALESCE(billing_cycle, 'MONTHLY') as billing_cycle,
                COALESCE(calling_suspended, FALSE) as calling_suspended,
                suspension_reason,
                support_category,
                COALESCE(support_charge_inr, 0.00) as support_charge_inr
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
                outstanding_balance_inr, status, due_date, grace_period_end,
                period_start, period_end, total_calls, billable_minutes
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
      db.query(
        `SELECT
           COUNT(*)::int as total_entries,
           COALESCE(SUM(amount_inr), 0)::numeric as net_ledger_inr,
           COALESCE(SUM(amount_paise), 0)::bigint as net_ledger_paise,
           COALESCE(SUM(billable_minutes), 0)::int as net_billable_minutes
         FROM public.billing_ledger
         WHERE organization_id = $1`,
        [organizationId]
      ),
      db.query(
        `SELECT
           COUNT(CASE WHEN billing_status = 'PENDING_RECONCILIATION' THEN 1 END)::int as pending_transcript_calls,
           COUNT(CASE WHEN billing_finalized_at IS NOT NULL THEN 1 END)::int as finalized_calls,
           COUNT(CASE WHEN billing_status = 'IN_PROGRESS' THEN 1 END)::int as in_progress_calls
         FROM public.call_records
         WHERE organization_id = $1`,
        [organizationId]
      ),
      db.query(
        `SELECT 
           COALESCE(SUM(
             CASE 
               WHEN billable_minutes > 0 THEN billable_minutes
               WHEN duration_seconds > 0 THEN GREATEST(1, CEIL(duration_seconds / 60.0))
               ELSE 1
             END
           ), 0)::int as unbilled_billable_minutes,
           COALESCE(SUM(
             CASE 
               WHEN call_charge_paise > 0 THEN call_charge_paise / 100.0
               WHEN billable_amount_inr IS NOT NULL AND billable_amount_inr > 0 THEN billable_amount_inr
               ELSE GREATEST(1, CEIL(COALESCE(duration_seconds, 0) / 60.0)) * COALESCE(rate_per_minute, ${CUSTOMER_RATE_PER_MIN})
             END
           ), 0)::numeric(12, 2) as unbilled_call_usage_inr
         FROM public.call_records
         WHERE organization_id = $1 AND billing_status = 'UNBILLED'
           AND (status = 'COMPLETED' OR duration_seconds > 0 OR call_charge_paise > 0)`,
        [organizationId]
      ),
      db.query(
        `SELECT COALESCE(SUM(amount_inr), 0)::numeric(12, 2) as unbilled_support_inr
         FROM public.billing_ledger
         WHERE organization_id = $1
           AND transaction_type IN ('USAGE_CHARGE', 'SUPPORT_CHARGE', 'SUPPORT_FEE')
           AND (billing_status = 'UNBILLED' OR billing_status IS NULL)
           AND invoice_id IS NULL`,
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
    const ledger = ledgerRes.rows[0] || {};
    const callCounts = callCountsRes.rows[0] || {};

    const unbilledCallMins = parseInt(unbilledCallsRes.rows[0]?.unbilled_billable_minutes || '0', 10);
    const unbilledCallAmount = parseFloat(unbilledCallsRes.rows[0]?.unbilled_call_usage_inr || '0');
    const unbilledSupportAmount = parseFloat(unbilledSupportRes.rows[0]?.unbilled_support_inr || '0');

    // Resolve Support Category and configured Support Charge
    const supportCategory = org.support_category || null;
    const resolvedSupport = resolveSupportCharge(supportCategory);
    const configuredSupportCharge = resolvedSupport ? resolvedSupport.chargeInr : (org.support_charge_inr ? parseFloat(org.support_charge_inr) : 0);
    let effectiveUnbilledSupport = unbilledSupportAmount;
    if (effectiveUnbilledSupport === 0 && configuredSupportCharge > 0) {
      const invoicedSupport = invoices.some((i) => JSON.stringify(i).toLowerCase().includes('support'));
      if (!invoicedSupport) {
        effectiveUnbilledSupport = configuredSupportCharge;
      }
    }

    const orgUnbilled = parseFloat(org.unbilled_usage_inr || '0');
    const currentPeriodUsage = Number((unbilledCallAmount + effectiveUnbilledSupport).toFixed(2));
    const currentPeriodMinutes = unbilledCallMins;

    const totalBillableMinutes = unbilledCallMins;
    const finalizedBillingInr = parseFloat(ledger.net_ledger_inr || '0');
    const finalizedCalls = callCounts.finalized_calls || 0;
    const pendingTranscriptCalls = callCounts.pending_transcript_calls || 0;
    const pendingTranscriptBillingInr = Number((pendingTranscriptCalls * CUSTOMER_RATE_PER_MIN).toFixed(2));
    const inProgressCalls = callCounts.in_progress_calls || 0;
    const callsProcessed = usage.total_calls || 0;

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
      telephonyRatePerMin: parseFloat(org.telephony_rate_per_min || String(CUSTOMER_RATE_PER_MIN)),
      telephonyBillableMinutes: unbilledCallMins,
      callUsageAmountInr: unbilledCallAmount,
      supportCategory,
      supportChargesInr: effectiveUnbilledSupport,
      supportChargeInr: configuredSupportCharge,
      currentPeriodUsage,
      currentPeriodMinutes,
      unbilledUsage: currentPeriodUsage,
      unbilledMinutes: currentPeriodMinutes,
      creditLimit: parseFloat(org.credit_limit_inr || '25000'),
      outstandingAmount: Math.round(outstandingAmount * 100) / 100,
      totalOutstandingAmount: Math.round(outstandingAmount * 100) / 100,
      overdueAmount: Math.round(overdueAmount * 100) / 100,
      nextDueDate,
      paymentStatus,
      callingSuspended: org.calling_suspended,
      suspensionReason: org.suspension_reason,
      totalSpent: parseFloat(usage.total_spent_inr || '0'),
      totalCalls: usage.total_calls || 0,
      callsProcessed,
      completedCalls: usage.completed_calls || 0,
      totalBillableMinutes,
      finalizedCalls,
      finalizedBillingInr,
      pendingTranscriptCalls,
      pendingTranscriptBillingInr,
      inProgressCalls,
      recentInvoices: invoices.slice(0, 10),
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

  /**
   * Starts the dispatch-to-terminal billing clock when provider accepts dispatch
   */
  public async recordDispatchAccepted(params: {
    callRecordId: string;
    organizationId: string;
    executionId: string;
    userId?: string | null;
    ratePerMinute?: number;
    callType?: string;
    dispatchAcceptedAt?: Date | string;
    dispatchRequestedAt?: Date | string;
    providerRequestStartedAt?: Date | string;
    campaignStartedAt?: Date | string;
  }): Promise<void> {
    await this.ensureSchema();
    const rate = params.ratePerMinute !== undefined ? params.ratePerMinute : CUSTOMER_RATE_PER_MIN;
    const acceptedAt = params.dispatchAcceptedAt ? new Date(params.dispatchAcceptedAt) : new Date();

    await db.query(
      `UPDATE public.call_records
       SET dispatch_accepted_at = COALESCE(dispatch_accepted_at, $1),
           dispatch_requested_at = COALESCE(dispatch_requested_at, $2),
           provider_request_started_at = COALESCE(provider_request_started_at, $3),
           campaign_started_at = COALESCE(campaign_started_at, $4),
           provider_execution_id = COALESCE(provider_execution_id, $5),
           bolna_execution_id = COALESCE(bolna_execution_id, $5),
           billing_status = 'IN_PROGRESS',
           user_id = COALESCE(user_id, $6),
           rate_per_minute = $7,
           call_type = COALESCE(call_type, $8),
           updated_at = NOW()
       WHERE id = $9 AND organization_id = $10`,
      [
        acceptedAt,
        params.dispatchRequestedAt ? new Date(params.dispatchRequestedAt) : null,
        params.providerRequestStartedAt ? new Date(params.providerRequestStartedAt) : null,
        params.campaignStartedAt ? new Date(params.campaignStartedAt) : null,
        params.executionId,
        params.userId || null,
        rate,
        params.callType || 'OUTBOUND',
        params.callRecordId,
        params.organizationId,
      ]
    );
  }

  /**
   * Finalizes call billing upon terminal status (completed, failed, busy, no-answer, etc.)
   * Enforces exact paise representation, idempotency via UNIQUE provider_execution_id,
   * CEIL minute rounding (MAX(1, CEIL(sec/60)) * 350 paise), and transcript-based finalization.
   */
  public async finalizeCallBilling(params: {
    callRecordId: string;
    executionId: string;
    organizationId: string;
    terminalStatus: string;
    terminalTimestamp?: Date | string;
    actualProviderCost?: number;
    bolnaDurationSeconds?: number;
    userId?: string | null;
    callType?: string;
    transcriptAvailableAt?: Date | string | null;
    transcriptReceivedAt?: Date | string | null;
    transcriptText?: string | null;
    isAttempted?: boolean;
    campaignStartedAt?: Date | string | null;
    dispatchRequestedAt?: Date | string | null;
    providerRequestStartedAt?: Date | string | null;
    dispatchAcceptedAt?: Date | string | null;
    callStartedAt?: Date | string | null;
    callEndedAt?: Date | string | null;
  }): Promise<FinalizeBillingResult & { pendingReconciliation?: boolean }> {
    await this.ensureSchema();

    const {
      callRecordId,
      executionId,
      organizationId,
      terminalStatus,
      terminalTimestamp,
      actualProviderCost = 0,
      bolnaDurationSeconds = 0,
    } = params;

    // 1. Idempotency check: exactly one finalized billing entry per accepted provider_execution_id
    const existingLedger = await db.query(
      `SELECT id, amount_inr, amount_paise, billable_minutes, billable_duration_seconds
       FROM public.billing_ledger
       WHERE provider_execution_id = $1`,
      [executionId]
    );

    if (existingLedger.rowCount && existingLedger.rowCount > 0) {
      const row = existingLedger.rows[0];
      return {
        settled: true,
        isDuplicate: true,
        billableDurationSeconds: row.billable_duration_seconds || 0,
        billableMinutes: row.billable_minutes || 0,
        customerChargeInr: parseFloat(row.amount_inr || '0'),
        amountPaise: row.amount_paise || 0,
        providerCostInr: actualProviderCost,
        providerCostPaise: Math.round(actualProviderCost * 100),
        discrepancySeconds: 0,
      };
    }

    // 2. Fetch call record with tenant isolation
    const callRes = await db.query(
      `SELECT * FROM public.call_records WHERE id = $1 AND organization_id = $2`,
      [callRecordId, organizationId]
    );

    if (callRes.rowCount === 0) {
      throw new Error(`Call record ${callRecordId} not found for organization ${organizationId}`);
    }

    const call = callRes.rows[0];
    const termUpper = (terminalStatus || call.status || 'INITIATED').toUpperCase();

    // 3. Billing Eligibility
    // Rule A & B: Local validation failure or provider rejection -> ₹0
    const isDispatchRejected = termUpper === 'REJECTED' || params.isAttempted === false;
    if (isDispatchRejected) {
      await db.query(
        `UPDATE public.call_records
         SET status = $1,
             billable_duration_seconds = 0,
             billable_minutes = 0,
             call_charge_paise = 0,
             customer_charge_paise = 0,
             billable_amount_inr = 0.0000,
             rate_per_minute = ${CUSTOMER_RATE_PER_MIN},
             billing_status = 'UNBILLED',
             billing_finalized_at = NOW(),
             updated_at = NOW()
         WHERE id = $2 AND organization_id = $3`,
        [terminalStatus, callRecordId, organizationId]
      );

      return {
        settled: true,
        isDuplicate: false,
        billableDurationSeconds: 0,
        billableMinutes: 0,
        customerChargeInr: 0,
        amountPaise: 0,
        providerCostInr: 0,
        providerCostPaise: 0,
        discrepancySeconds: 0,
      };
    }

    // Rule C, D, E, F: Provider accepted dispatch and call reached telephony
    const hasTranscript = Boolean(params.transcriptText || call.transcript_text);
    const isNoAnswerOrFailed = ['NO_ANSWER', 'BUSY', 'FAILED', 'CANCELLED'].includes(termUpper);

    // Section 4: If completed call has no transcript yet, keep bill in PENDING_RECONCILIATION
    if (termUpper === 'COMPLETED' && !hasTranscript && !params.transcriptAvailableAt) {
      await db.query(
        `UPDATE public.call_records
         SET status = 'COMPLETED',
             billing_status = 'PENDING_RECONCILIATION',
             sync_status = 'PENDING',
             updated_at = NOW()
         WHERE id = $1 AND organization_id = $2`,
        [callRecordId, organizationId]
      );

      return {
        settled: false,
        isDuplicate: false,
        pendingReconciliation: true,
        billableDurationSeconds: 0,
        billableMinutes: 0,
        customerChargeInr: 0,
        amountPaise: 0,
        providerCostInr: actualProviderCost,
        providerCostPaise: Math.round(actualProviderCost * 100),
        discrepancySeconds: 0,
      };
    }

    // 4. Resolve Independent Required Timestamps
    const campaignStartedAt = params.campaignStartedAt
      ? new Date(params.campaignStartedAt)
      : call.campaign_started_at ? new Date(call.campaign_started_at) : null;

    const dispatchRequestedAt = params.dispatchRequestedAt
      ? new Date(params.dispatchRequestedAt)
      : call.dispatch_requested_at ? new Date(call.dispatch_requested_at) : null;

    const providerRequestStartedAt = params.providerRequestStartedAt
      ? new Date(params.providerRequestStartedAt)
      : call.provider_request_started_at ? new Date(call.provider_request_started_at) : null;

    const dispatchAcceptedAt = params.dispatchAcceptedAt
      ? new Date(params.dispatchAcceptedAt)
      : call.dispatch_accepted_at
      ? new Date(call.dispatch_accepted_at)
      : call.start_time
      ? new Date(call.start_time)
      : new Date();

    const callStartedAt = params.callStartedAt
      ? new Date(params.callStartedAt)
      : call.call_started_at
      ? new Date(call.call_started_at)
      : dispatchAcceptedAt;

    const callEndedAt = params.callEndedAt
      ? new Date(params.callEndedAt)
      : call.call_ended_at
      ? new Date(call.call_ended_at)
      : terminalTimestamp
      ? new Date(terminalTimestamp)
      : new Date();

    const transcriptAvailableAt = params.transcriptAvailableAt
      ? new Date(params.transcriptAvailableAt)
      : hasTranscript
      ? (call.transcript_available_at ? new Date(call.transcript_available_at) : (terminalTimestamp ? new Date(terminalTimestamp) : new Date()))
      : null;

    const transcriptReceivedAt = params.transcriptReceivedAt
      ? new Date(params.transcriptReceivedAt)
      : hasTranscript
      ? (call.transcript_received_at ? new Date(call.transcript_received_at) : new Date())
      : null;

    const billingFinalizedAt = new Date();

    // 5. Calculate Configured Billable Duration
    // For calls with transcript: accepted dispatch to transcript availability interval
    // For no-answer / failed telephony attempts: provider terminal timestamp
    let billableDurationSeconds = 0;
    if (transcriptAvailableAt && dispatchAcceptedAt) {
      const elapsed = Math.round((transcriptAvailableAt.getTime() - dispatchAcceptedAt.getTime()) / 1000);
      billableDurationSeconds = elapsed > 0 ? elapsed : bolnaDurationSeconds;
    } else if (terminalTimestamp && dispatchAcceptedAt) {
      const elapsed = Math.round((new Date(terminalTimestamp).getTime() - dispatchAcceptedAt.getTime()) / 1000);
      billableDurationSeconds = elapsed > 0 ? elapsed : bolnaDurationSeconds;
    } else {
      billableDurationSeconds = bolnaDurationSeconds;
    }

    if (billableDurationSeconds <= 0 && bolnaDurationSeconds > 0) {
      billableDurationSeconds = bolnaDurationSeconds;
    }

    // 6. Apply the central pricing rule: every started minute at the rate stored on the call
    // billable_minutes = MAX(1, CEIL(billable_duration_seconds / 60))
    const billableMinutes = Math.max(1, Math.ceil(billableDurationSeconds / 60));
    const ratePerMin = resolveCallRate(call.created_at, call.rate_per_minute);
    const ratePaise = Math.round(ratePerMin * 100);
    const callChargePaise = billableMinutes * ratePaise;
    const subtotalPaise = callChargePaise;

    // Fetch active pricing for tax configuration
    const pricingRes = await db.query(
      `SELECT processing_pricing_type, processing_fee_inr, tax_configured,
              cgst_rate_percent, sgst_rate_percent, igst_rate_percent, tax_mode, gstin
       FROM public.billing_pricing_configs
       WHERE (organization_id = $1 OR organization_id IS NULL) AND is_active = TRUE
       ORDER BY organization_id NULLS LAST
       LIMIT 1`,
      [organizationId]
    );
    const pricingRow = pricingRes.rows[0] || {};

    let taxAmountPaise = 0;
    let taxBreakdown: any = {};
    const taxConfigured = Boolean(pricingRow.tax_configured);

    if (taxConfigured && subtotalPaise > 0) {
      const cgstRate = parseFloat(pricingRow.cgst_rate_percent ?? '9.0');
      const sgstRate = parseFloat(pricingRow.sgst_rate_percent ?? '9.0');
      const cgstPaise = Math.round(subtotalPaise * (cgstRate / 100));
      const sgstPaise = Math.round(subtotalPaise * (sgstRate / 100));
      taxAmountPaise = cgstPaise + sgstPaise;
      taxBreakdown = {
        tax_configured: true,
        mode: pricingRow.tax_mode || 'INTRA_STATE',
        cgst_rate_percent: cgstRate,
        cgst_paise: cgstPaise,
        sgst_rate_percent: sgstRate,
        sgst_paise: sgstPaise,
        total_tax_paise: taxAmountPaise,
      };
    } else {
      taxBreakdown = {
        tax_configured: false,
        status: 'PENDING',
        note: 'Tax pending until organization GSTIN and tax mode are configured',
      };
    }

    const totalCustomerChargePaise = subtotalPaise + taxAmountPaise;
    const customerChargeInr = totalCustomerChargePaise / 100;
    const amountPaise = totalCustomerChargePaise;

    const providerCostPaise = Math.round(actualProviderCost * 100);
    const providerCostStatus = actualProviderCost > 0 ? 'RECONCILED' : 'ESTIMATED';
    const grossMarginPaise = totalCustomerChargePaise - providerCostPaise;
    const durationDiscrepancySeconds = billableDurationSeconds - bolnaDurationSeconds;
    const finalUserId = params.userId || call.user_id || null;
    const finalCallType = params.callType || call.call_type || 'OUTBOUND';

    const pricingBreakdown = {
      processing_fee_paise: 0,
      processing_fee_inr: 0,
      call_usage_fee_paise: callChargePaise,
      call_usage_fee_inr: callChargePaise / 100,
      billable_duration_seconds: billableDurationSeconds,
      actual_call_duration_seconds: bolnaDurationSeconds,
      billable_minutes: billableMinutes,
      rate_per_minute: ratePerMin,
      tax_amount_paise: taxAmountPaise,
      tax_amount_inr: taxAmountPaise / 100,
      total_customer_charge_paise: totalCustomerChargePaise,
      total_customer_charge_inr: customerChargeInr,
      provider_cost_paise: providerCostPaise,
      provider_cost_inr: actualProviderCost,
      gross_margin_paise: grossMarginPaise,
      gross_margin_inr: grossMarginPaise / 100,
      provider_cost_status: providerCostStatus,
    };

    // 7. Atomic Settlement Transaction
    await db.transaction(async (client) => {
      // 1. Insert into public.billing_ledger (ACID, ON CONFLICT DO NOTHING for executionId)
      await client.query(
        `INSERT INTO public.billing_ledger (
           organization_id, user_id, call_id, provider, provider_execution_id,
           transaction_type, call_type, dispatch_accepted_at, billing_stopped_at,
           billable_duration_seconds, billable_minutes, rate_per_minute,
           amount_paise, amount_inr, provider_cost_paise, provider_cost_inr,
           processing_fee_paise, call_usage_fee_paise, tax_amount_paise, gross_margin_paise,
           call_charge_paise, currency, idempotency_key, description, metadata,
           created_at, billing_finalized_at
         ) VALUES (
           $1, $2, $3, 'bolna', $4,
           'CALL_USAGE', $5, $6, $7,
           $8, $9, $10,
           $11, $12, $13, $14,
           0, $15, $16, $17,
           $18, 'INR', $19, $20, $21,
           NOW(), $22
         )
         ON CONFLICT (provider_execution_id) DO NOTHING`,
        [
          organizationId,
          finalUserId,
          callRecordId,
          executionId,
          finalCallType,
          dispatchAcceptedAt,
          callEndedAt,
          billableDurationSeconds,
          billableMinutes,
          ratePerMin,
          amountPaise,
          customerChargeInr,
          providerCostPaise,
          actualProviderCost,
          callChargePaise,
          taxAmountPaise,
          grossMarginPaise,
          callChargePaise,
          `ledger_${executionId}`,
          `Call Usage: ${billableDurationSeconds}s (${billableMinutes} min @ ₹${ratePerMin.toFixed(2)}/min) - Execution ${executionId}`,
          JSON.stringify({
            executionId,
            terminalStatus,
            bolnaDurationSeconds,
            durationDiscrepancySeconds,
            pricingBreakdown,
            taxBreakdown,
          }),
          billingFinalizedAt,
        ]
      );

      // Ensure credit_transactions table is updated for legacy compatibility
      await client.query(
        `INSERT INTO public.credit_transactions (
           organization_id, call_record_id, type, amount_inr,
           balance_after_inr, reference_id, description, metadata
         ) VALUES ($1, $2, 'SETTLEMENT', $3, 0, $4, $5, $6)
         ON CONFLICT DO NOTHING`,
        [
          organizationId,
          callRecordId,
          customerChargeInr,
          executionId,
          `Call settlement: ${billableDurationSeconds}s (${billableMinutes} min @ ₹${ratePerMin.toFixed(2)}/min)`,
          JSON.stringify({ executionId, billableMinutes, amountPaise }),
        ]
      );

      // 2. Update call_records with all Section 5 required timestamps & amounts
      await client.query(
        `UPDATE public.call_records
         SET status = $1,
             campaign_started_at = COALESCE($2, campaign_started_at),
             dispatch_requested_at = COALESCE($3, dispatch_requested_at),
             provider_request_started_at = COALESCE($4, provider_request_started_at),
             dispatch_accepted_at = COALESCE($5, dispatch_accepted_at),
             provider_execution_id = COALESCE($6, provider_execution_id),
             call_started_at = COALESCE($7, call_started_at),
             call_ended_at = COALESCE($8, call_ended_at),
             transcript_available_at = $9,
             transcript_received_at = $10,
             billing_stopped_at = $8,
             billing_duration_seconds = $11,
             actual_call_duration_seconds = $12,
             billable_duration_seconds = $11,
             billable_seconds = $13,
             billable_minutes = $14,
             rate_per_minute = $15,
             call_charge_paise = $16,
             customer_charge_paise = $17,
             total_customer_charge_paise = $17,
             call_usage_fee_paise = $16,
             processing_fee_paise = 0,
             tax_amount_paise = $18,
             billable_amount_inr = $19,
             billing_finalized_at = $20,
             tax_breakdown = $21::jsonb,
             pricing_breakdown = $22::jsonb,
             provider_cost_status = $23,
             provider_cost = $24,
             provider_cost_paise = $25,
             bolna_duration_seconds = $12,
             duration_discrepancy_seconds = $26,
             billing_status = 'UNBILLED',
             user_id = COALESCE(user_id, $27),
             updated_at = NOW()
         WHERE id = $28`,
        [
          terminalStatus,
          campaignStartedAt,
          dispatchRequestedAt,
          providerRequestStartedAt,
          dispatchAcceptedAt,
          executionId,
          callStartedAt,
          callEndedAt,
          transcriptAvailableAt,
          transcriptReceivedAt,
          billableDurationSeconds,
          bolnaDurationSeconds,
          billableMinutes * 60,
          billableMinutes,
          ratePerMin,
          callChargePaise,
          totalCustomerChargePaise,
          taxAmountPaise,
          customerChargeInr,
          billingFinalizedAt,
          JSON.stringify(taxBreakdown),
          JSON.stringify(pricingBreakdown),
          providerCostStatus,
          actualProviderCost,
          providerCostPaise,
          durationDiscrepancySeconds,
          finalUserId,
          callRecordId,
        ]
      );

      // 3. Accumulate unbilled usage on organization if charge > 0
      if (customerChargeInr > 0) {
        await client.query(
          `UPDATE public.organizations
           SET unbilled_usage_inr = COALESCE(unbilled_usage_inr, 0) + $1,
               updated_at = NOW()
           WHERE id = $2`,
          [customerChargeInr, organizationId]
        );
      }
    });

    return {
      settled: true,
      isDuplicate: false,
      billableDurationSeconds,
      billableMinutes,
      customerChargeInr,
      amountPaise,
      providerCostInr: actualProviderCost,
      providerCostPaise,
      discrepancySeconds: durationDiscrepancySeconds,
    };
  }

  /**
   * Fetches independent ledger entries from public.billing_ledger
   */
  public async getLedgerEntries(
    organizationId: string,
    options: { limit?: number; offset?: number } = {}
  ) {
    await this.ensureSchema();
    const limit = Math.min(options.limit || 50, 200);
    const offset = Math.max(options.offset || 0, 0);

    const [rowsRes, countRes] = await Promise.all([
      db.query(
        `SELECT bl.*, cr.recipient_phone, a.name as agent_name
         FROM public.billing_ledger bl
         LEFT JOIN public.call_records cr ON bl.call_id = cr.id
         LEFT JOIN public.agents a ON cr.agent_id = a.id
         WHERE bl.organization_id = $1
         ORDER BY bl.created_at DESC
         LIMIT $2 OFFSET $3`,
        [organizationId, limit, offset]
      ),
      db.query(
        `SELECT COUNT(*)::int as total,
                COALESCE(SUM(amount_paise), 0)::bigint as total_paise,
                COALESCE(SUM(amount_inr), 0)::numeric as total_inr,
                COALESCE(SUM(billable_minutes), 0)::int as total_minutes
         FROM public.billing_ledger
         WHERE organization_id = $1`,
        [organizationId]
      ),
    ]);

    return {
      success: true,
      total: countRes.rows[0]?.total || 0,
      totalPaise: parseInt(countRes.rows[0]?.total_paise || '0', 10),
      totalInr: parseFloat(countRes.rows[0]?.total_inr || '0'),
      totalMinutes: countRes.rows[0]?.total_minutes || 0,
      entries: rowsRes.rows,
    };
  }
}

export const billingService = new BillingService();
export default billingService;
