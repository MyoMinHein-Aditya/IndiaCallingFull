import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { db } from '@/lib/db/db';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.BILLING_VIEW);
    const { id: invoiceId } = await params;

    const [invRes, orgRes, paymentsRes] = await Promise.all([
      db.query(
        `SELECT * FROM public.demo_invoices WHERE id = $1 AND organization_id = $2`,
        [invoiceId, session.organizationId]
      ),
      db.query(
        `SELECT name, legal_name, industry, address, contact_email, contact_phone
         FROM public.organizations WHERE id = $1`,
        [session.organizationId]
      ),
      db.query(
        `SELECT amount_inr, payment_method, payment_reference, created_at
         FROM public.demo_payments WHERE demo_invoice_id = $1 AND organization_id = $2
         ORDER BY created_at ASC`,
        [invoiceId, session.organizationId]
      ),
    ]);

    if ((invRes.rowCount ?? 0) === 0) {
      return NextResponse.json({ error: 'Demo invoice not found' }, { status: 404 });
    }

    const inv = invRes.rows[0];
    const org = orgRes.rows[0] || {};
    const payments = paymentsRes.rows;

    const subtotal = parseFloat(inv.subtotal_inr || '0');
    const taxRate = parseFloat(inv.tax_rate_percent || '18');
    const tax = parseFloat(inv.tax_inr || '0');
    const cgst = parseFloat(inv.cgst_inr || '0');
    const sgst = parseFloat(inv.sgst_inr || '0');
    const total = parseFloat(inv.total_amount_inr || '0');
    const paid = parseFloat(inv.amount_paid_inr || '0');
    const outstanding = Math.max(0, total - paid);

    // An invoice can span a price change, so show the average rate it was raised at
    const averageRate = inv.billable_minutes > 0 ? subtotal / inv.billable_minutes : CUSTOMER_RATE_PER_MIN;
    const rateLabel = `₹${averageRate.toFixed(2)}/min`;

    const issueDate = new Date(inv.created_at).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const periodStart = new Date(inv.billing_period_start).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const periodEnd = new Date(inv.billing_period_end).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const itemized = Array.isArray(inv.itemized_charges) ? inv.itemized_charges : [];

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>DEMO INVOICE ${inv.invoice_number} - India Calling</title>
  <style>
    @page { size: A4; margin: 15mm; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1f2937;
      margin: 0;
      padding: 20px;
      font-size: 12px;
      line-height: 1.5;
      position: relative;
    }
    .watermark {
      position: fixed;
      top: 40%;
      left: 10%;
      width: 80%;
      text-align: center;
      font-size: 52px;
      font-weight: 900;
      color: rgba(239, 68, 68, 0.12);
      transform: rotate(-30deg);
      pointer-events: none;
      z-index: 1000;
      border: 6px dashed rgba(239, 68, 68, 0.2);
      padding: 20px;
      border-radius: 12px;
      letter-spacing: 2px;
    }
    .demo-banner {
      background: #fef2f2;
      border: 2px solid #ef4444;
      color: #b91c1c;
      padding: 12px;
      border-radius: 8px;
      text-align: center;
      font-weight: 800;
      font-size: 14px;
      letter-spacing: 1px;
      margin-bottom: 25px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      border-bottom: 2px solid #E6DFD1;
      padding-bottom: 20px;
    }
    .logo { font-size: 20px; font-weight: 800; color: #111827; letter-spacing: -0.5px; }
    .badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #f87171;
    }
    .grid { display: flex; justify-content: space-between; margin-top: 25px; }
    .box { width: 48%; }
    .title { font-weight: 700; color: #4b5563; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px; margin-bottom: 5px; }
    table { width: 100%; border-collapse: collapse; margin-top: 25px; }
    th { background: #f9fafb; color: #4b5563; font-weight: 600; text-align: left; padding: 10px; font-size: 11px; border-bottom: 1px solid #E6DFD1; }
    td { padding: 10px; border-bottom: 1px solid #f3f4f6; }
    .text-right { text-align: right; }
    .totals { margin-top: 25px; width: 45%; margin-left: auto; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; }
    .totals-grand { font-size: 14px; font-weight: 800; border-top: 2px solid #111827; padding-top: 8px; margin-top: 6px; }
    .footer {
      margin-top: 40px;
      border-top: 1px solid #E6DFD1;
      padding-top: 15px;
      font-size: 10px;
      color: #6b7280;
      text-align: center;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="watermark">
    DEMO — NOT A TAX INVOICE
  </div>

  <div class="no-print" style="margin-bottom: 15px; text-align: right;">
    <button onclick="window.print()" style="padding: 8px 16px; background: #E65C00; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 12px;">Print or Save PDF</button>
  </div>

  <div class="demo-banner">
    ⚠️ DEMO — NOT A TAX INVOICE (DEMONSTRATION ONLY)
  </div>

  <div class="header">
    <div>
      <div class="logo"><span style="color: #FF6A00;">IndiaCalling</span><span style="color: #00C853;">.ai</span></div>
      <div style="color: #6b7280; font-size: 11px;">Enterprise Voice AI Platform</div>
      <div style="margin-top: 4px; font-size: 11px; font-weight: 600; color: #b91c1c;">GSTIN: DEMO-NOT-REGISTERED</div>
      <div style="font-size: 11px; color: #6b7280;">Tax Mode: Demonstration Only</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 18px; font-weight: 800; color: #b91c1c;">DEMO INVOICE</div>
      <div style="font-family: monospace; font-size: 13px; font-weight: 700; margin-top: 3px;">${inv.invoice_number}</div>
      <div style="margin-top: 6px;">
        <span class="badge">${inv.status}</span>
      </div>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="title">Billed To (Workspace)</div>
      <div style="font-weight: 700; font-size: 13px;">${org.legal_name || org.name || 'Demonstration Client'}</div>
      <div style="color: #4b5563;">${org.address || 'Demonstration Workspace Account'}</div>
      <div style="color: #4b5563;">Email: ${org.contact_email || 'demo@client'}</div>
      <div style="color: #4b5563;">Industry: ${org.industry || 'Technology & Voice AI'}</div>
    </div>
    <div class="box" style="text-align: right;">
      <div class="title">Demo Invoice Details</div>
      <div><strong>Issue Date:</strong> ${issueDate}</div>
      <div><strong>Billing Period:</strong> ${periodStart} – ${periodEnd}</div>
      <div><strong>Pricing Rate:</strong> ${rateLabel}</div>
      <div><strong>Rounding Rule:</strong> MAX(1, CEIL(duration / 60))</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th class="text-right">Usage Units</th>
        <th class="text-right">Rate</th>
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
          <td><strong>${item.description || 'Call Duration Charges'}</strong></td>
          <td class="text-right">${item.units || '-'}</td>
          <td class="text-right">${rateLabel}</td>
          <td class="text-right">₹${parseFloat(item.amountInr || '0').toFixed(2)}</td>
        </tr>`
              )
              .join('')
          : `
        <tr>
          <td>
            <strong>Call Duration Charges</strong>
            <div style="color: #6b7280; font-size: 10px;">${inv.total_calls} calls processed (${inv.billable_minutes} billable minutes)</div>
          </td>
          <td class="text-right">${inv.billable_minutes} mins</td>
          <td class="text-right">${rateLabel}</td>
          <td class="text-right">₹${subtotal.toFixed(2)}</td>
        </tr>`
      }
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row">
      <span>Taxable Amount (Pre-Tax):</span>
      <span>₹${subtotal.toFixed(2)}</span>
    </div>
    <div class="totals-row" style="color: #6b7280;">
      <span>CGST (${(taxRate / 2).toFixed(1)}%):</span>
      <span>₹${cgst.toFixed(2)}</span>
    </div>
    <div class="totals-row" style="color: #6b7280;">
      <span>SGST (${(taxRate / 2).toFixed(1)}%):</span>
      <span>₹${sgst.toFixed(2)}</span>
    </div>
    <div class="totals-row" style="color: #6b7280;">
      <span>Total Illustrative Tax (${taxRate.toFixed(1)}%):</span>
      <span>₹${tax.toFixed(2)}</span>
    </div>
    <div class="totals-row totals-grand">
      <span>Total Illustrative Amount:</span>
      <span>₹${total.toFixed(2)}</span>
    </div>
    <div class="totals-row" style="color: #0F7240; font-weight: 600;">
      <span>Demo Amount Settled:</span>
      <span>₹${paid.toFixed(2)}</span>
    </div>
    <div class="totals-row" style="font-weight: 800; color: ${outstanding > 0 ? '#b91c1c' : '#0F7240'}; border-top: 1px dashed #d1d5db; padding-top: 6px;">
      <span>Simulated Balance:</span>
      <span>₹${outstanding.toFixed(2)}</span>
    </div>
  </div>

  ${
    payments.length > 0
      ? `
  <div style="margin-top: 30px;">
    <div class="title">Demo Payment Records</div>
    <table style="margin-top: 8px;">
      <thead>
        <tr>
          <th>Date</th>
          <th>Reference #</th>
          <th>Method</th>
          <th class="text-right">Amount (INR)</th>
          <th class="text-center">Status</th>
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
          <td class="text-center"><span class="badge">${p.status}</span></td>
        </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>`
      : ''
  }

  <div class="footer">
    <div style="font-weight: 700; color: #b91c1c;">THIS DOCUMENT IS FOR DEMONSTRATION AND SIMULATION PURPOSES ONLY.</div>
    <div>It does not constitute a valid tax invoice under Indian GST law. No actual commercial transactions or liabilities exist.</div>
  </div>
</body>
</html>`;

    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `inline; filename="demo-invoice-${inv.invoice_number}.html"`,
      },
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    return NextResponse.json(
      { error: error.message || 'Failed to render demo invoice PDF' },
      { status: error.statusCode || 500 }
    );
  }
}
