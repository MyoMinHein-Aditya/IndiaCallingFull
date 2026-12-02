import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { demoBillingService } from '@/lib/billing/demoBillingService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function GET(request: NextRequest) {
  const correlationId = request.headers.get('x-correlation-id') || structuredLogger.generateCorrelationId('demo_billing_get');

  try {
    const session = await requireSession(request);
    const { searchParams } = new URL(request.url);
    const taxRate = parseFloat(searchParams.get('taxRate') || '18');

    const overview = await demoBillingService.getDemoOverview(session.organizationId, taxRate);
    return NextResponse.json({ success: true, ...overview, correlationId });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch demo billing data', correlationId },
      { status: statusCode }
    );
  }
}

export async function POST(request: NextRequest) {
  const correlationId = request.headers.get('x-correlation-id') || structuredLogger.generateCorrelationId('demo_billing_post');

  try {
    const session = await requireSession(request, PERMISSIONS.BILLING_MANAGE);
    const body = await request.json().catch(() => ({}));
    const action = body.action || 'GENERATE_INVOICE';

    if (action === 'GENERATE_INVOICE') {
      const invoice = await demoBillingService.generateDemoInvoice(session.organizationId, {
        periodStart: body.periodStart,
        periodEnd: body.periodEnd,
        taxRatePercent: body.taxRatePercent,
      });

      return NextResponse.json({
        success: true,
        message: 'Demo invoice generated successfully. Strictly isolated from financial ledger.',
        invoice,
        correlationId,
      });
    }

    if (action === 'SIMULATE_PAYMENT') {
      const { demoInvoiceId, amountInr } = body;
      if (!demoInvoiceId || !amountInr) {
        return NextResponse.json({ error: 'Missing demoInvoiceId or amountInr' }, { status: 400 });
      }

      const payment = await demoBillingService.recordDemoPayment(
        session.organizationId,
        demoInvoiceId,
        amountInr
      );

      return NextResponse.json({
        success: true,
        message: 'Demo payment recorded successfully. No actual funds collected.',
        payment,
        correlationId,
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to process demo billing request', correlationId },
      { status: statusCode }
    );
  }
}
