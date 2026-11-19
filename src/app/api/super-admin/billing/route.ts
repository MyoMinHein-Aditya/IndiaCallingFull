import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdminSession(request);
    const url = new URL(request.url);
    const search = url.searchParams.get('search') || undefined;
    const status = url.searchParams.get('status') || undefined;
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);

    const data = await superAdminService.getBillingOverview({ search, status, page, limit });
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

    return NextResponse.json({ error: 'Unsupported billing action' }, { status: 400 });
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to process billing operation' },
      { status }
    );
  }
}
