import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { callHistoryService } from '@/lib/services/callHistoryService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.CALL_VIEW);
    const { searchParams } = new URL(request.url);

    // If client requested filter options (agents, campaigns, projects)
    if (searchParams.get('mode') === 'filters') {
      const filterOptions = await callHistoryService.getFilterOptions(session.organizationId);
      return NextResponse.json({
        success: true,
        ...filterOptions,
      });
    }

    const agentId = searchParams.get('agentId') || undefined;
    const agentType = (searchParams.get('agentType') as 'ALL' | 'MAIN' | 'SUB') || undefined;
    const campaignId = searchParams.get('campaignId') || undefined;
    const projectId = searchParams.get('projectId') || undefined;
    const status = searchParams.get('status') || undefined;
    const syncStatus = searchParams.get('syncStatus') || undefined;
    const transferStatus = searchParams.get('transferStatus') || undefined;
    const search = searchParams.get('search') || undefined;
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    let hasTranscript: boolean | undefined = undefined;
    if (searchParams.has('hasTranscript')) {
      hasTranscript = searchParams.get('hasTranscript') === 'true';
    }

    let hasRecording: boolean | undefined = undefined;
    if (searchParams.has('hasRecording')) {
      hasRecording = searchParams.get('hasRecording') === 'true';
    }

    const result = await callHistoryService.listCalls(session.organizationId, {
      search,
      agentId,
      agentType,
      campaignId,
      projectId,
      status,
      syncStatus,
      transferStatus,
      hasTranscript,
      hasRecording,
      startDate,
      endDate,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      total: result.total,
      limit: result.limit,
      offset: result.offset,
      calls: result.calls,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch call history' },
      { status }
    );
  }
}
