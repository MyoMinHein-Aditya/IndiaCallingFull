import { db } from '@/lib/db/db';

export interface CallingAccessCheck {
  allowed: boolean;
  reason?: string;
  creditLimit?: number;
  unbilledUsage?: number;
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
        ADD COLUMN IF NOT EXISTS invoice_id VARCHAR(100);
      `);

      // 3. Create invoices table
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

        CREATE INDEX IF NOT EXISTS idx_invoices_org ON public.invoices(organization_id);
        CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);
      `);

      this.schemaInitialized = true;
    } catch (err) {
      console.error('[BillingService] Schema initialization notice:', err);
    }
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

    // 1. Direct suspension flag check
    if (org.calling_suspended) {
      return {
        allowed: false,
        reason: org.suspension_reason || 'Calling access is currently suspended. Please contact billing support.',
        creditLimit,
        unbilledUsage,
      };
    }

    // 2. Check for overdue invoices past due date
    const overdueRes = await db.query(
      `SELECT invoice_number, total_amount_inr, due_date 
       FROM public.invoices 
       WHERE organization_id = $1 AND (status = 'OVERDUE' OR (status = 'ISSUED' AND due_date < NOW()))
       ORDER BY due_date ASC LIMIT 1`,
      [organizationId]
    );

    if ((overdueRes.rowCount ?? 0) > 0) {
      const inv = overdueRes.rows[0];
      const overdueAmount = parseFloat(inv.total_amount_inr || '0').toFixed(2);
      const dueDate = new Date(inv.due_date).toLocaleDateString('en-IN');
      return {
        allowed: false,
        reason: `Calling access suspended: Invoice ${inv.invoice_number} (₹${overdueAmount}) is past due date (${dueDate}). Please settle outstanding invoice to resume calling.`,
        creditLimit,
        unbilledUsage,
      };
    }

    // 3. Postpaid Access Granted
    return {
      allowed: true,
      creditLimit,
      unbilledUsage,
    };
  }

  /**
   * Decimal-safe call charge calculation
   * ₹3.50 per billable minute (rounded up to nearest minute)
   */
  public calculateCallCharge(durationSeconds: number, ratePerMin = 3.50): {
    durationSeconds: number;
    billableSeconds: number;
    billableMinutes: number;
    chargeInr: number;
  } {
    if (durationSeconds <= 0) {
      return {
        durationSeconds: 0,
        billableSeconds: 0,
        billableMinutes: 0,
        chargeInr: 0,
      };
    }

    const billableMinutes = Math.ceil(durationSeconds / 60);
    const chargeInr = parseFloat((billableMinutes * ratePerMin).toFixed(4));

    return {
      durationSeconds,
      billableSeconds: durationSeconds,
      billableMinutes,
      chargeInr,
    };
  }

  /**
   * Accumulate unbilled usage for a completed call
   */
  public async accumulateUsage(params: {
    callRecordId: string;
    organizationId: string;
    durationSeconds: number;
    ratePerMin?: number;
  }): Promise<{ chargeInr: number; billableMinutes: number }> {
    await this.ensureSchema();

    const { callRecordId, organizationId, durationSeconds, ratePerMin = 3.50 } = params;
    const calc = this.calculateCallCharge(durationSeconds, ratePerMin);

    await db.transaction(async (client) => {
      // 1. Update call_record
      await client.query(
        `UPDATE public.call_records 
         SET billable_seconds = $1,
             billable_amount_inr = $2,
             billing_status = 'UNBILLED',
             updated_at = NOW()
         WHERE id = $3 AND organization_id = $4`,
        [calc.billableSeconds, calc.chargeInr, callRecordId, organizationId]
      );

      // 2. Accumulate unbilled usage in organization
      if (calc.chargeInr > 0) {
        await client.query(
          `UPDATE public.organizations 
           SET unbilled_usage_inr = COALESCE(unbilled_usage_inr, 0) + $1,
               updated_at = NOW()
           WHERE id = $2`,
          [calc.chargeInr, organizationId]
        );
      }
    });

    return { chargeInr: calc.chargeInr, billableMinutes: calc.billableMinutes };
  }
}

export const billingService = new BillingService();
export default billingService;
