import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdminSession(request);
    const url = new URL(request.url);
    const search = url.searchParams.get('search') || undefined;
    const status = (url.searchParams.get('status') || 'ALL') as any;

    const data = await superAdminService.getServiceControlMatrix({ search, status });
    return NextResponse.json(data);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch service control matrix' },
      { status }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSuperAdminSession(request);
    const body = await request.json();
    const { organizationId, targetStatus, reason } = body;

    if (!organizationId) throw new Error('organizationId is required');
    if (!targetStatus) throw new Error('targetStatus is required');

    const result = await superAdminService.updateOrganizationCanonicalStatus(
      organizationId,
      targetStatus,
      reason,
      session.userId
    );
    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to update organization status' },
      { status }
    );
  }
}
