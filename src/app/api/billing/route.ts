import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { billingService } from '@/lib/billing/billingService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const overview = await billingService.getBillingOverview(session.organizationId);
    return NextResponse.json(overview);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch billing info' },
      { status: error.statusCode || 500 }
    );
  }
}
