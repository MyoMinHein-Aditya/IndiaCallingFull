import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);

    // 1. Fetch organization postpaid configuration and rate
    const orgRes = await db.query(
      `SELECT id, name, telephony_rate_per_min, balance_inr, 
              COALESCE(unbilled_usage_inr, 0) as unbilled_usage_inr,
              COALESCE(credit_limit_inr, 25000.00) as credit_limit_inr,
              COALESCE(billing_mode, 'POSTPAID') as billing_mode,
              COALESCE(billing_cycle, 'MONTHLY') as billing_cycle,
              COALESCE(calling_suspended, FALSE) as calling_suspended,
              suspension_reason
       FROM public.organizations
       WHERE id = $1`,
      [session.organizationId]
    );

    if (orgRes.rowCount === 0) {
      return NextResponse.json({ error: 'Organization not found' }, { status: 404 });
    }

    const org = orgRes.rows[0];

    // 2. Aggregate telephony usage from call_records
    const usageRes = await db.query(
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
      [session.organizationId]
    );

    const usage = usageRes.rows[0];
    const totalMinutes = Math.ceil(parseInt(usage.billable_seconds || '0', 10) / 60);
    const unbilledMinutes = Math.ceil(parseInt(usage.unbilled_seconds || '0', 10) / 60);

    // Current billing cycle: First day to last day of current month
    const now = new Date();
    const cycleStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const cycleEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

    return NextResponse.json({
      success: true,
      billingMode: org.billing_mode,
      billingCycle: org.billing_cycle,
      telephonyRatePerMin: parseFloat(org.telephony_rate_per_min || '3.50'),
      unbilledUsage: parseFloat(usage.unbilled_spent_inr || org.unbilled_usage_inr || '0'),
      unbilledMinutes,
      creditLimit: parseFloat(org.credit_limit_inr || '25000'),
      callingSuspended: org.calling_suspended,
      suspensionReason: org.suspension_reason,
      totalSpent: parseFloat(usage.total_spent_inr || '0'),
      totalCalls: usage.total_calls,
      completedCalls: usage.completed_calls,
      totalBillableMinutes: totalMinutes,
      cycleStart,
      cycleEnd,
      balance: parseFloat(org.balance_inr || '0'), // legacy backward compatibility
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch billing info' },
      { status: 500 }
    );
  }
}
