import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { billingService } from '@/lib/billing/billingService';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    await billingService.ensureSchema();

    const invRes = await db.query(
      `SELECT * FROM public.invoices 
       WHERE organization_id = $1 
       ORDER BY created_at DESC`,
      [session.organizationId]
    );

    return NextResponse.json({
      success: true,
      invoices: invRes.rows.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoice_number,
        billingCycle: inv.billing_cycle,
        periodStart: inv.period_start,
        periodEnd: inv.period_end,
        totalCalls: inv.total_calls,
        connectedCalls: inv.connected_calls,
        billableMinutes: inv.billable_minutes,
        subtotalInr: parseFloat(inv.subtotal_inr || '0'),
        taxInr: parseFloat(inv.tax_inr || '0'),
        totalAmountInr: parseFloat(inv.total_amount_inr || '0'),
        status: inv.status,
        issueDate: inv.issue_date,
        dueDate: inv.due_date,
        paidAt: inv.paid_at,
        paymentReference: inv.payment_reference,
      })),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch invoices' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);
    await billingService.ensureSchema();

    if (!hasPermission(session.role, PERMISSIONS.BILLING_MANAGE, session.permissions)) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { action = 'generate', invoiceId, paymentReference } = body;

    if (action === 'pay') {
      if (!invoiceId) {
        return NextResponse.json({ error: 'invoiceId is required to settle payment' }, { status: 400 });
      }

      const updateRes = await db.query(
        `UPDATE public.invoices 
         SET status = 'PAID',
             paid_at = NOW(),
             payment_reference = $1,
             updated_at = NOW()
         WHERE id = $2 AND organization_id = $3
         RETURNING *`,
        [paymentReference || `PAY-${Date.now().toString().slice(-6)}`, invoiceId, session.organizationId]
      );

      if ((updateRes.rowCount ?? 0) === 0) {
        return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
      }

      // Check if any other invoices are overdue
      const overdueCheck = await db.query(
        `SELECT id FROM public.invoices WHERE organization_id = $1 AND status = 'OVERDUE'`,
        [session.organizationId]
      );

      // If no overdue invoices remain, un-suspend calling access immediately
      if ((overdueCheck.rowCount ?? 0) === 0) {
        await db.query(
          `UPDATE public.organizations 
           SET calling_suspended = FALSE,
               suspension_reason = NULL,
               updated_at = NOW()
           WHERE id = $1`,
          [session.organizationId]
        );
      }

      return NextResponse.json({
        success: true,
        message: 'Invoice marked as paid. Calling access active.',
        invoice: updateRes.rows[0],
      });
    }

    if (action === 'generate') {
      // 1. Gather unbilled call records
      const unbilled = await db.query(
        `SELECT COUNT(*)::int as total_calls,
                COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END), 0)::int as connected_calls,
                COALESCE(SUM(billable_seconds), 0)::int as billable_seconds,
                COALESCE(SUM(billable_amount_inr), 0)::numeric as subtotal_inr
         FROM public.call_records
         WHERE organization_id = $1 AND billing_status = 'UNBILLED'`,
        [session.organizationId]
      );

      const usage = unbilled.rows[0];
      const subtotal = parseFloat(usage.subtotal_inr || '0');
      const totalCalls = usage.total_calls || 0;
      const connectedCalls = usage.connected_calls || 0;
      const billableSeconds = usage.billable_seconds || 0;
      const billableMinutes = Math.ceil(billableSeconds / 60);

      // If no unbilled usage exists, return current status
      if (subtotal <= 0 && totalCalls === 0) {
        return NextResponse.json({
          success: true,
          message: 'No unbilled call usage to invoice at this time.',
          generated: false,
        });
      }

      // 18% GST Calculation
      const tax = parseFloat((subtotal * 0.18).toFixed(2));
      const totalAmount = parseFloat((subtotal + tax).toFixed(2));

      const now = new Date();
      const invoiceNumber = `INV-${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
      const newInvoiceId = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // Net 7 Days

      await db.transaction(async (client) => {
        // Insert invoice
        await client.query(
          `INSERT INTO public.invoices (
            id, organization_id, invoice_number, billing_cycle,
            period_start, period_end, total_calls, connected_calls,
            billable_seconds, billable_minutes, subtotal_inr, tax_inr,
            total_amount_inr, status, issue_date, due_date
          ) VALUES ($1, $2, $3, 'MONTHLY', NOW() - INTERVAL '30 days', NOW(), $4, $5, $6, $7, $8, $9, $10, 'ISSUED', NOW(), $11)`,
          [
            newInvoiceId,
            session.organizationId,
            invoiceNumber,
            totalCalls,
            connectedCalls,
            billableSeconds,
            billableMinutes,
            subtotal,
            tax,
            totalAmount,
            dueDate,
          ]
        );

        // Mark calls as INVOICED
        await client.query(
          `UPDATE public.call_records 
           SET billing_status = 'INVOICED',
               invoice_id = $1,
               updated_at = NOW()
           WHERE organization_id = $2 AND billing_status = 'UNBILLED'`,
          [newInvoiceId, session.organizationId]
        );

        // Reset organization unbilled usage
        await client.query(
          `UPDATE public.organizations 
           SET unbilled_usage_inr = GREATEST(0, COALESCE(unbilled_usage_inr, 0) - $1),
               updated_at = NOW()
           WHERE id = $2`,
          [subtotal, session.organizationId]
        );
      });

      return NextResponse.json({
        success: true,
        message: `Invoice ${invoiceNumber} generated successfully.`,
        generated: true,
        invoiceNumber,
        totalAmount,
        dueDate,
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to process invoice action' },
      { status: 500 }
    );
  }
}
