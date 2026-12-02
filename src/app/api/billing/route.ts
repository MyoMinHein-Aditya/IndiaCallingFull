import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { billingService } from '@/lib/billing/billingService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const overview = await billingService.getBillingOverview(session.organizationId);
    return NextResponse.json(overview);
  } catch (error: any) {
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: request.nextUrl?.pathname || '/api/billing',
        method: request.method,
        category: 'BILLING',
        errorCode: 'FETCH_BILLING_ERROR',
        message: error.message || 'Failed to fetch billing info',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to fetch billing info', correlationId },
      { status: statusCode }
    );
  }
}
