import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { callHistoryService } from '@/lib/services/callHistoryService';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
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
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch call details' },
      { status }
    );
  }
}
