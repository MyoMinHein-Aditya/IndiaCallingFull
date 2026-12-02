import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);
    
    // Check if the current session is an active Super Admin impersonation session
    const impersonation = session.impersonation;
    if (!impersonation?.isImpersonating) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only active Super Admin support sessions can bill support charges' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const feeInr = parseFloat(body.feeInr || body.amountInr);
    const description = body.description || 'Managed Support & Workspace Operation Service';

    if (isNaN(feeInr) || feeInr <= 0) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'A valid positive fee amount in INR is required' },
        { status: 400 }
      );
    }

    const orgId = session.organizationId;
    const ledgerId = `led_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const paise = Math.round(feeInr * 100);

    // 1. Insert billing ledger entry
    await db.query(
      `INSERT INTO public.billing_ledger (
        id, organization_id, transaction_type, amount_inr, amount_paise, description, metadata, created_at
      ) VALUES ($1, $2, 'USAGE_CHARGE', $3, $4, $5, $6, NOW())`,
      [
        ledgerId,
        orgId,
        feeInr,
        paise,
        description,
        JSON.stringify({
          serviceType: 'MANAGED_OPERATION_SUPPORT',
          billedByAdminEmail: impersonation.superAdminEmail,
          billedByAdminUserId: impersonation.superAdminUserId,
          targetOrganizationName: impersonation.targetOrganizationName,
          chargedAt: new Date().toISOString(),
        }),
      ]
    );

    // 2. Update unbilled usage on target organization
    try {
      await db.query(
        `UPDATE public.organizations 
         SET unbilled_usage_inr = COALESCE(unbilled_usage_inr, 0) + $1, updated_at = NOW() 
         WHERE id = $2`,
        [feeInr, orgId]
      );
    } catch {
      // If unbilled_usage_inr column doesn't exist, ignore
    }

    // 3. Log audit entry
    try {
      await db.query(
        `INSERT INTO public.super_admin_audit_logs (
          actor_user_id, action, target_organization_id, reason, metadata, created_at
        ) VALUES ($1, $2, $3, $4, $5, NOW())`,
        [
          impersonation.superAdminUserId,
          'SUPER_ADMIN_SUPPORT_CHARGE_APPLIED',
          orgId,
          `Billed ₹${feeInr} support charge to ${impersonation.targetOrganizationName}: ${description}`,
          JSON.stringify({
            feeInr,
            description,
            ledgerId,
            adminEmail: impersonation.superAdminEmail,
          }),
        ]
      );
    } catch (auditErr) {
      console.warn('[Audit] Failed to log support charge:', auditErr);
    }

    return NextResponse.json({
      success: true,
      message: `Support fee of ₹${feeInr.toFixed(2)} charged to ${impersonation.targetOrganizationName}'s ledger successfully.`,
      ledgerId,
      amountInr: feeInr,
    });
  } catch (error: any) {
    const statusCode = error.statusCode || 500;
    const correlationId = structuredLogger.logServerError(
      {
        route: '/api/super-admin/impersonate/charge',
        method: 'POST',
        category: 'BILLING',
        errorCode: 'SUPPORT_CHARGE_ERROR',
        message: error.message || 'Failed to bill support fee',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to bill support fee', correlationId },
      { status: statusCode }
    );
  }
}
