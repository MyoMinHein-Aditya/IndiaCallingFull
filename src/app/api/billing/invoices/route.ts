import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { billingService } from '@/lib/billing/billingService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
import { platformPolicy } from '@/lib/auth/platform';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    await billingService.ensureSchema();

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.BILLING_VIEW, session.permissions)) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const invoiceId = searchParams.get('id');

    let queryStr = `
      SELECT id, invoice_number, billing_cycle, period_start, period_end,
             total_calls, connected_calls, billable_seconds, billable_minutes,
             provider_cost_inr, margin_amount_inr, subtotal_inr, tax_rate_percent,
             tax_inr, tax_breakdown, total_amount_inr, amount_paid_inr,
             outstanding_balance_inr, status, issue_date, due_date,
             grace_period_end, paid_at, payment_reference, itemized_charges,
             created_at
      FROM public.invoices 
      WHERE organization_id = $1
    `;
    const params: any[] = [session.organizationId];

    if (invoiceId) {
      queryStr += ` AND id = $2`;
      params.push(invoiceId);
    } else {
      queryStr += ` ORDER BY issue_date DESC, created_at DESC`;
    }

    const invRes = await db.query(queryStr, params);

    // If fetching single invoice, also fetch payments history
    if (invoiceId && (invRes.rowCount ?? 0) > 0) {
      const inv = invRes.rows[0];
      const paymentsRes = await db.query(
        `SELECT id, amount_inr, payment_method, payment_reference, notes, created_at
         FROM public.invoice_payments
         WHERE invoice_id = $1 AND organization_id = $2
         ORDER BY created_at DESC`,
        [invoiceId, session.organizationId]
      );

      const totalAmount = parseFloat(inv.total_amount_inr || '0');
      const amountPaid = parseFloat(inv.amount_paid_inr || '0');
      const outstanding = inv.outstanding_balance_inr !== null
        ? parseFloat(inv.outstanding_balance_inr)
        : Math.max(0, totalAmount - amountPaid);

      return NextResponse.json({
        success: true,
        invoice: {
          id: inv.id,
          invoiceNumber: inv.invoice_number,
          billingCycle: inv.billing_cycle,
          periodStart: inv.period_start,
          periodEnd: inv.period_end,
          totalCalls: inv.total_calls,
          connectedCalls: inv.connected_calls,
          billableMinutes: inv.billable_minutes,
          subtotalInr: parseFloat(inv.subtotal_inr || '0'),
          taxRatePercent: parseFloat(inv.tax_rate_percent || '18'),
          taxInr: parseFloat(inv.tax_inr || '0'),
          taxBreakdown: Array.isArray(inv.tax_breakdown) ? inv.tax_breakdown : [],
          totalAmountInr: totalAmount,
          amountPaidInr: amountPaid,
          outstandingBalanceInr: outstanding,
          status: inv.status,
          issueDate: inv.issue_date,
          dueDate: inv.due_date,
          gracePeriodEnd: inv.grace_period_end,
          paidAt: inv.paid_at,
          paymentReference: inv.payment_reference,
          itemizedCharges: Array.isArray(inv.itemized_charges) ? inv.itemized_charges : [],
          payments: paymentsRes.rows.map((p) => ({
            id: p.id,
            amountInr: parseFloat(p.amount_inr),
            paymentMethod: p.payment_method,
            paymentReference: p.payment_reference,
            notes: p.notes,
            createdAt: p.created_at,
          })),
        },
      });
    }

    return NextResponse.json({
      success: true,
      invoices: invRes.rows.map((inv) => {
        const totalAmount = parseFloat(inv.total_amount_inr || '0');
        const amountPaid = parseFloat(inv.amount_paid_inr || '0');
        const outstanding = inv.outstanding_balance_inr !== null
          ? parseFloat(inv.outstanding_balance_inr)
          : Math.max(0, totalAmount - amountPaid);

        return {
          id: inv.id,
          invoiceNumber: inv.invoice_number,
          billingCycle: inv.billing_cycle,
          periodStart: inv.period_start,
          periodEnd: inv.period_end,
          totalCalls: inv.total_calls,
          connectedCalls: inv.connected_calls,
          billableMinutes: inv.billable_minutes,
          subtotalInr: parseFloat(inv.subtotal_inr || '0'),
          taxRatePercent: parseFloat(inv.tax_rate_percent || '18'),
          taxInr: parseFloat(inv.tax_inr || '0'),
          taxBreakdown: Array.isArray(inv.tax_breakdown) ? inv.tax_breakdown : [],
          totalAmountInr: totalAmount,
          amountPaidInr: amountPaid,
          outstandingBalanceInr: outstanding,
          status: inv.status,
          issueDate: inv.issue_date,
          dueDate: inv.due_date,
          gracePeriodEnd: inv.grace_period_end,
          paidAt: inv.paid_at,
          paymentReference: inv.payment_reference,
          itemizedCharges: Array.isArray(inv.itemized_charges) ? inv.itemized_charges : [],
        };
      }),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch invoices' },
      { status: error.statusCode || 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);
    await billingService.ensureSchema();

    const body = await request.json().catch(() => ({}));
    const { action = 'generate', invoiceId, amount, paymentMethod, paymentReference, notes, billingCycle } = body;
    const isPlatformOperator = platformPolicy.isPlatformOperatorSession(session);

    if (!isPlatformOperator && !rolePolicy.hasPermission(session.role, PERMISSIONS.BILLING_MANAGE, session.permissions)) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    if (action === 'pay') {
      // Recording a payment marks an invoice paid and changes balances. With no payment gateway
      // connected this is a manual, platform-operator-only action.
      if (!isPlatformOperator) {
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Invoice payments are recorded by IndiaCalling. Contact IndiaCalling to settle this invoice.',
          },
          { status: 403 }
        );
      }
      if (session.organizationId === 'platform') {
        return NextResponse.json(
          { error: 'Open the organization (impersonate) to record a payment against its invoice.' },
          { status: 400 }
        );
      }
      if (!invoiceId) {
        return NextResponse.json({ error: 'invoiceId is required to record payment' }, { status: 400 });
      }

      const numAmount = amount !== undefined ? parseFloat(amount) : undefined;
      if (numAmount !== undefined && (isNaN(numAmount) || numAmount <= 0)) {
        return NextResponse.json({ error: 'Payment amount must be greater than zero' }, { status: 400 });
      }

      const payResult = await billingService.recordPayment({
        invoiceId,
        organizationId: session.organizationId,
        amount: numAmount,
        paymentMethod: paymentMethod || 'NEFT',
        paymentReference,
        notes,
        userId: session.userId,
      });

      return NextResponse.json({
        success: true,
        message: payResult.message,
        invoice: payResult.invoice,
        payment: payResult.payment,
      });
    }

    if (action === 'generate') {
      const genResult = await billingService.generateInvoice({
        organizationId: session.organizationId,
        billingCycle: billingCycle || undefined,
      });

      if (!genResult.generated) {
        return NextResponse.json({
          success: true,
          message: genResult.message,
          generated: false,
        });
      }

      return NextResponse.json({
        success: true,
        message: genResult.message,
        generated: true,
        invoice: genResult.invoice,
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to process invoice action' },
      { status: error.statusCode || 500 }
    );
  }
}
