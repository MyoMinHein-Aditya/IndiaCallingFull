import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!hasPermission(session.role, PERMISSIONS.BILLING_MANAGE, session.permissions)) {
      return NextResponse.json(
        { error: 'Forbidden: You do not have permission to top up credits' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { amount, paymentMethod = 'RAZORPAY_DEMO', referenceId } = body;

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
        [numAmount, session.organizationId]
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
          session.organizationId,
          numAmount,
          newBalance,
          generatedRef,
          `Credit wallet top-up of ₹${numAmount.toFixed(2)} via ${paymentMethod}`,
          JSON.stringify({
            paymentMethod,
            initiatedBy: session.userId,
            userEmail: session.email,
          }),
        ]
      );

      // 3. Log to audit trail
      await client.query(
        `INSERT INTO public.audit_logs (
           organization_id, user_id, action, resource_type, resource_id, details
         ) VALUES ($1, $2, 'CREDIT_WALLET_TOPUP', 'BILLING', $3, $4)`,
        [
          session.organizationId,
          session.userId,
          txRes.rows[0].id,
          JSON.stringify({
            amount: numAmount,
            newBalance,
            referenceId: generatedRef,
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
    console.error('Wallet top-up error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process wallet top-up' },
      { status: 500 }
    );
  }
}
