import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { callHistoryService } from '@/lib/services/callHistoryService';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.CALL_VIEW);
    const { id } = await params;

    const call = await callHistoryService.getCallDetails(id, session.organizationId);

    if (!call) {
      return NextResponse.json(
        { error: 'Call record not found or unauthorized' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      call,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch call details' },
      { status }
    );
  }
}
