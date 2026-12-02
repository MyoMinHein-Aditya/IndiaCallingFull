import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { callHistoryService } from '@/lib/services/callHistoryService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.CALL_DISPATCH);
    const { id: callId } = await params;

    const result = await callHistoryService.syncCall(callId, session.organizationId);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Call synchronization failed' },
        { status: result.error?.includes('not found') ? 404 : 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Call execution synchronized successfully',
      call: result.call,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Call synchronization failed' },
      { status }
    );
  }
}
