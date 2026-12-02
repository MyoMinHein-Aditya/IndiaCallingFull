import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { billingService } from '@/lib/billing/billingService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    await billingService.ensureSchema();

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.BILLING_VIEW, session.permissions)) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { id: invoiceId } = await params;

    const [invRes, orgRes, paymentsRes] = await Promise.all([
      db.query(
        `SELECT * FROM public.invoices WHERE id = $1 AND organization_id = $2`,
        [invoiceId, session.organizationId]
      ),
      db.query(
        `SELECT name, legal_name, industry, address, contact_email, contact_phone
         FROM public.organizations WHERE id = $1`,
        [session.organizationId]
      ),
      db.query(
        `SELECT amount_inr, payment_method, payment_reference, created_at
         FROM public.invoice_payments WHERE invoice_id = $1 AND organization_id = $2
         ORDER BY created_at ASC`,
        [invoiceId, session.organizationId]
      ),
    ]);

    if ((invRes.rowCount ?? 0) === 0) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }

    const inv = invRes.rows[0];
    const org = orgRes.rows[0] || {};
    const payments = paymentsRes.rows;

    const subtotal = parseFloat(inv.subtotal_inr || '0');
    const tax = parseFloat(inv.tax_inr || '0');
    const total = parseFloat(inv.total_amount_inr || '0');
    const paid = parseFloat(inv.amount_paid_inr || '0');
    const outstanding = inv.outstanding_balance_inr !== null
      ? parseFloat(inv.outstanding_balance_inr)
      : Math.max(0, total - paid);

    const issueDate = new Date(inv.issue_date).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const dueDate = new Date(inv.due_date).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const periodStart = new Date(inv.period_start).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const periodEnd = new Date(inv.period_end).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const taxBreakdown = Array.isArray(inv.tax_breakdown) ? inv.tax_breakdown : [];
    const itemized = Array.isArray(inv.itemized_charges) ? inv.itemized_charges : [];

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Tax Invoice ${inv.invoice_number} - India Calling</title>
  <style>
    @page { size: A4; margin: 15mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1f2937; margin: 0; padding: 20px; font-size: 12px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #E6DFD1; padding-bottom: 20px; }
    .logo { font-size: 20px; font-weight: 800; color: #111827; letter-spacing: -0.5px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: 700; text-transform: uppercase; }
    .badge-paid { background: #dcfce7; color: #0F7240; }
    .badge-partially { background: #fef3c7; color: #b45309; }
    .badge-overdue { background: #fee2e2; color: #b91c1c; }
    .badge-issued { background: #e0e7ff; color: #3730a3; }
    .grid { display: flex; justify-content: space-between; margin-top: 25px; }
    .box { width: 48%; }
    .title { font-weight: 700; color: #4b5563; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px; margin-bottom: 5px; }
    table { width: 100%; border-collapse: collapse; margin-top: 30px; }
    th { background: #f9fafb; color: #4b5563; font-weight: 600; text-align: left; padding: 10px; font-size: 11px; border-bottom: 1px solid #E6DFD1; }
    td { padding: 10px; border-bottom: 1px solid #f3f4f6; }
    .text-right { text-align: right; }
    .totals { margin-top: 25px; width: 45%; margin-left: auto; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; }
    .totals-grand { font-size: 14px; font-weight: 800; border-top: 2px solid #111827; padding-top: 8px; margin-top: 6px; }
    .footer { margin-top: 40px; border-top: 1px solid #E6DFD1; padding-top: 15px; font-size: 10px; color: #6b7280; text-align: center; }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 20px; text-align: right;">
    <button onclick="window.print()" style="padding: 8px 16px; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 12px;">Print or Save as PDF</button>
  </div>

  <div class="header">
    <div>
      <div class="logo"><span style="color: #FF6A00;">IndiaCalling</span><span style="color: #00C853;">.ai</span></div>
      <div style="color: #6b7280; font-size: 11px;">Enterprise AI Voice & Telephony Platform</div>
      <div style="font-size: 11px;">Bengaluru, Karnataka, India</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 18px; font-weight: 800; color: #111827;">TAX INVOICE</div>
      <div style="font-family: monospace; font-size: 13px; font-weight: 700; margin-top: 3px;">${inv.invoice_number}</div>
      <div style="margin-top: 6px;">
        <span class="badge ${
          inv.status === 'PAID' ? 'badge-paid' : inv.status === 'PARTIALLY_PAID' ? 'badge-partially' : inv.status === 'OVERDUE' ? 'badge-overdue' : 'badge-issued'
        }">${inv.status}</span>
      </div>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="title">Billed To</div>
      <div style="font-weight: 700; font-size: 13px;">${org.legal_name || org.name}</div>
      <div style="color: #4b5563;">${org.address || 'Address on file'}</div>
      <div style="color: #4b5563;">Email: ${org.contact_email || 'billing@client'}</div>
      <div style="color: #4b5563;">Phone: ${org.contact_phone || 'N/A'}</div>
      <div style="color: #4b5563;">Industry: ${org.industry || 'Commercial Services'}</div>
    </div>
    <div class="box" style="text-align: right;">
      <div class="title">Invoice Details</div>
      <div><strong>Issue Date:</strong> ${issueDate}</div>
      <div><strong>Payment Due Date:</strong> ${dueDate}</div>
      <div><strong>Billing Period:</strong> ${periodStart} – ${periodEnd}</div>
      <div><strong>Billing Cycle:</strong> ${inv.billing_cycle || 'MONTHLY'}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th class="text-right">Usage Units</th>
        <th class="text-right">Amount (INR)</th>
      </tr>
    </thead>
    <tbody>
      ${
        itemized.length > 0
          ? itemized
              .map(
                (item: any) => `
        <tr>
          <td>
            <strong>${item.description}</strong>
          </td>
          <td class="text-right">${item.units || '-'}</td>
          <td class="text-right">₹${parseFloat(item.amountInr || '0').toFixed(2)}</td>
        </tr>`
              )
              .join('')
          : `
        <tr>
          <td>
            <strong>Postpaid Voice AI & Telephony Execution</strong>
            <div style="color: #6b7280; font-size: 10px;">${inv.connected_calls || 0} connected calls (${inv.billable_minutes || 0} billable minutes)</div>
          </td>
          <td class="text-right">${inv.billable_minutes || 0} mins</td>
          <td class="text-right">₹${subtotal.toFixed(2)}</td>
        </tr>`
      }
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row">
      <span>Subtotal (Pre-Tax):</span>
      <span>₹${subtotal.toFixed(2)}</span>
    </div>
    ${
      taxBreakdown.length > 0
        ? taxBreakdown
            .map(
              (tb: any) => `
      <div class="totals-row" style="color: #6b7280;">
        <span>${tb.taxType}:</span>
        <span>₹${parseFloat(tb.amountInr || '0').toFixed(2)}</span>
      </div>`
            )
            .join('')
        : `
      <div class="totals-row" style="color: #6b7280;">
        <span>Applicable GST (18%):</span>
        <span>₹${tax.toFixed(2)}</span>
      </div>`
    }
    <div class="totals-row totals-grand">
      <span>Total Payable:</span>
      <span>₹${total.toFixed(2)}</span>
    </div>
    <div class="totals-row" style="color: #0F7240; font-weight: 600;">
      <span>Amount Paid:</span>
      <span>₹${paid.toFixed(2)}</span>
    </div>
    <div class="totals-row" style="font-weight: 800; color: ${outstanding > 0 ? '#b91c1c' : '#0F7240'}; border-top: 1px dashed #d1d5db; padding-top: 6px;">
      <span>Outstanding Balance:</span>
      <span>₹${outstanding.toFixed(2)}</span>
    </div>
  </div>

  ${
    payments.length > 0
      ? `
  <div style="margin-top: 30px;">
    <div class="title">Payment Receipts Recorded</div>
    <table style="margin-top: 8px;">
      <thead>
        <tr>
          <th>Date</th>
          <th>Reference #</th>
          <th>Method</th>
          <th class="text-right">Amount (INR)</th>
        </tr>
      </thead>
      <tbody>
        ${payments
          .map(
            (p: any) => `
        <tr>
          <td>${new Date(p.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
          <td>${p.payment_reference}</td>
          <td>${p.payment_method}</td>
          <td class="text-right">₹${parseFloat(p.amount_inr).toFixed(2)}</td>
        </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>`
      : ''
  }

  <div class="footer">
    <div>This is an authorized computer-generated tax invoice issued by India Calling AI SaaS.</div>
    <div>For billing inquiries or NEFT payment advice, contact support@indiacalling.ai</div>
  </div>
</body>
</html>`;

    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `inline; filename="invoice-${inv.invoice_number}.html"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to render invoice PDF' },
      { status: error.statusCode || 500 }
    );
  }
}
