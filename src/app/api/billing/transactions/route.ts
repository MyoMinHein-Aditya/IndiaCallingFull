import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.BILLING_VIEW, session.permissions)) {
      return NextResponse.json(
        { error: 'Forbidden: Insufficient permissions' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const type = searchParams.get('type');

    let query = `
      SELECT id, type, amount_inr, balance_after_inr, reference_id,
             description, metadata, created_at
      FROM public.credit_transactions
      WHERE organization_id = $1
    `;
    const params: any[] = [session.organizationId];

    if (type) {
      params.push(type);
      query += ` AND type = $${params.length}`;
    }

    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`;
    params.push(limit);

    const result = await db.query(query, params);

    return NextResponse.json({
      success: true,
      transactions: result.rows.map((row) => ({
        ...row,
        amountInr: parseFloat(row.amount_inr),
        balanceAfterInr: parseFloat(row.balance_after_inr),
      })),
    });
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch transactions' },
      { status }
    );
  }
}
