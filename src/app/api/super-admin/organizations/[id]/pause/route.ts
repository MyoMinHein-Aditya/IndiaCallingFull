import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSuperAdminSession(request);
    const { id: organizationId } = await params;
    const body = await request.json().catch(() => ({}));

    const reason = body.reason;
    if (!reason || !reason.trim()) {
      return NextResponse.json(
        { error: 'A specific reason is required to pause organization services' },
        { status: 400 }
      );
    }

    const result = await superAdminService.pauseOrganization(
      organizationId,
      session.userId,
      reason
    );

    return NextResponse.json(result);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to pause organization services' },
      { status }
    );
  }
}
