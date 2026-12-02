import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { billingService } from '@/lib/billing/billingService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    await billingService.ensureSchema();

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.BILLING_VIEW, session.permissions)) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 100);

    const res = await db.query(
      `SELECT ip.id, ip.invoice_id, ip.amount_inr, ip.payment_method,
              ip.payment_reference, ip.notes, ip.created_at,
              inv.invoice_number
       FROM public.invoice_payments ip
       JOIN public.invoices inv ON ip.invoice_id = inv.id
       WHERE ip.organization_id = $1
       ORDER BY ip.created_at DESC
       LIMIT $2`,
      [session.organizationId, limit]
    );

    return NextResponse.json({
      success: true,
      payments: res.rows.map((r) => ({
        id: r.id,
        invoiceId: r.invoice_id,
        invoiceNumber: r.invoice_number,
        amountInr: parseFloat(r.amount_inr),
        paymentMethod: r.payment_method,
        paymentReference: r.payment_reference,
        notes: r.notes,
        createdAt: r.created_at,
      })),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch payment history' },
      { status: error.statusCode || 500 }
    );
  }
}
