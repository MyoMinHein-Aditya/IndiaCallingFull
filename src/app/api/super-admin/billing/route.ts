import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdminSession(request);
    const url = new URL(request.url);
    const action = url.searchParams.get('action');

    // Action to inspect real unbilled calls and usage for an organization
    if (action === 'GET_UNBILLED_USAGE') {
      const organizationId = url.searchParams.get('organizationId');
      if (!organizationId) {
        return NextResponse.json({ error: 'organizationId query parameter is required' }, { status: 400 });
      }
      const usage = await superAdminService.getOrganizationUnbilledUsage(organizationId);
      return NextResponse.json(usage);
    }

    const search = url.searchParams.get('search') || undefined;
    const status = url.searchParams.get('status') || undefined;
    const organizationId = url.searchParams.get('organizationId') || undefined;
    const sortBy = url.searchParams.get('sortBy') || undefined;
    const sortOrder = (url.searchParams.get('sortOrder') as 'ASC' | 'DESC') || undefined;
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);

    const data = await superAdminService.getBillingOverview({
      search,
      status,
      organizationId,
      sortBy,
      sortOrder,
      page,
      limit,
    });
    return NextResponse.json(data);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch billing overview' },
      { status }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSuperAdminSession(request);
    const body = await request.json();
    const { action, invoiceId, paymentReference } = body;

    if (action === 'MARK_PAID') {
      if (!invoiceId) throw new Error('Invoice ID is required');
      const updated = await superAdminService.markInvoicePaid(invoiceId, session.userId, paymentReference);
      return NextResponse.json({ success: true, invoice: updated });
    }

    if (action === 'GENERATE_FROM_USAGE') {
      const { organizationId, dueDate, billingCycle } = body;
      if (!organizationId) throw new Error('organizationId is required');

      const invoice = await superAdminService.generateInvoiceFromUnbilledUsage({
        organizationId,
        actorUserId: session.userId,
        dueDate,
        billingCycle,
      });

      return NextResponse.json({ success: true, invoice }, { status: 201 });
    }

    if (action === 'CREATE_INVOICE') {
      const {
        organizationId,
        invoiceNumber,
        subtotalInr,
        taxRatePercent,
        periodStart,
        periodEnd,
        dueDate,
        billingCycle,
        itemizedCharges,
      } = body;

      if (!organizationId) throw new Error('organizationId is required');
      if (subtotalInr === undefined || isNaN(parseFloat(subtotalInr))) {
        throw new Error('Valid subtotalInr is required');
      }
      if (!periodStart || !periodEnd || !dueDate) {
        throw new Error('periodStart, periodEnd, and dueDate are required');
      }

      const created = await superAdminService.createInvoice({
        organizationId,
        invoiceNumber,
        subtotalInr: parseFloat(subtotalInr),
        taxRatePercent: taxRatePercent ? parseFloat(taxRatePercent) : 18,
        periodStart,
        periodEnd,
        dueDate,
        billingCycle: billingCycle || 'MONTHLY',
        itemizedCharges,
        actorUserId: session.userId,
      });

      return NextResponse.json({ success: true, invoice: created }, { status: 201 });
    }

    return NextResponse.json({ error: 'Unsupported billing action' }, { status: 400 });
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to process billing operation' },
      { status }
    );
  }
}
