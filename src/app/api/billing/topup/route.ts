import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { platformPolicy } from '@/lib/auth/platform';

/**
 * POST /api/billing/topup
 * No payment gateway is connected, so organization users cannot add credit themselves
 * (501). Platform super admins (directly with { organizationId }, or while impersonating an
 * organization) can record a manual credit, which is audit-logged.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!platformPolicy.isPlatformOperatorSession(session)) {
      return NextResponse.json(
        {
          error: 'Not Implemented',
          code: 'PAYMENTS_NOT_CONNECTED',
          message: 'Online payment is not connected. Contact IndiaCalling to add credit.',
        },
        { status: 501 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { amount, referenceId, notes } = body;
    const paymentMethod = 'MANUAL_CREDIT_BY_PLATFORM_ADMIN';
    const targetOrganizationId: string | undefined = session.impersonation?.isImpersonating
      ? session.organizationId
      : typeof body.organizationId === 'string' && body.organizationId.trim()
        ? body.organizationId.trim()
        : undefined;
    if (!targetOrganizationId || targetOrganizationId === 'platform') {
      return NextResponse.json(
        { error: 'organizationId is required for a manual credit' },
        { status: 400 }
      );
    }
    const actorSuperAdminId = session.impersonation?.superAdminUserId || session.userId;

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount < 100) {
      return NextResponse.json(
        { error: 'Minimum top-up amount is ₹100.00' },
        { status: 400 }
      );
    }

    // Atomic transaction for credit wallet top-up
    const result = await db.transaction(async (client) => {
      // 1. Lock and update organization balance
      const updateRes = await client.query(
        `UPDATE public.organizations
         SET balance_inr = balance_inr + $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING balance_inr`,
        [numAmount, targetOrganizationId]
      );

      if (updateRes.rowCount === 0) {
        throw new Error('Organization not found');
      }

      const newBalance = parseFloat(updateRes.rows[0].balance_inr);
      const generatedRef = referenceId || `TXN_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

      // 2. Insert into financial ledger
      const txRes = await client.query(
        `INSERT INTO public.credit_transactions (
           organization_id, type, amount_inr, balance_after_inr,
           reference_id, description, metadata
         ) VALUES ($1, 'TOPUP', $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          targetOrganizationId,
          numAmount,
          newBalance,
          generatedRef,
          `Credit wallet top-up of ₹${numAmount.toFixed(2)} via ${paymentMethod}`,
          JSON.stringify({
            paymentMethod,
            initiatedBy: actorSuperAdminId,
            userEmail: session.impersonation?.superAdminEmail || session.email,
            manualCredit: true,
            notes: typeof notes === 'string' ? notes.slice(0, 500) : undefined,
          }),
        ]
      );

      // 3. Log to audit trail
      await client.query(
        `INSERT INTO public.audit_logs (
           organization_id, user_id, action, resource_type, resource_id, details
         ) VALUES ($1, $2, 'CREDIT_WALLET_MANUAL_CREDIT', 'BILLING', $3, $4)`,
        [
          targetOrganizationId,
          session.impersonation?.isImpersonating ? session.userId : null,
          txRes.rows[0].id,
          JSON.stringify({
            amount: numAmount,
            newBalance,
            referenceId: generatedRef,
            superAdminUserId: actorSuperAdminId,
            superAdminEmail: session.impersonation?.superAdminEmail || session.email,
            paymentMethod,
          }),
        ]
      );

      return {
        newBalance,
        transaction: txRes.rows[0],
      };
    });

    return NextResponse.json({
      success: true,
      message: `Successfully added ₹${numAmount.toFixed(2)} to credit wallet`,
      newBalance: result.newBalance,
      transaction: result.transaction,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') {
      return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    }
    console.error('Wallet top-up error:', error);
    return NextResponse.json(
      { error: error?.message === 'Organization not found' ? 'Organization not found' : 'Failed to process wallet top-up' },
      { status: error?.message === 'Organization not found' ? 404 : 500 }
    );
  }
}
