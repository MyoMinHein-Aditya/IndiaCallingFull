import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { billingService } from '@/lib/billing/billingService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.BILLING_VIEW, session.permissions)) {
      return NextResponse.json(
        { error: 'Forbidden: Insufficient permissions to view financial ledger' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);

    const result = await billingService.getLedgerEntries(session.organizationId, {
      limit,
      offset,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch billing ledger entries' },
      { status }
    );
  }
}
