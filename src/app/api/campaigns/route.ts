import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignService } from '@/lib/services/campaignService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.CAMPAIGN_VIEW);
    const campaigns = await campaignService.listCampaigns(session.organizationId);

    return NextResponse.json({
      success: true,
      campaigns,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: request.nextUrl?.pathname || '/api/campaigns',
        method: request.method,
        category: 'DATABASE',
        errorCode: 'FETCH_CAMPAIGNS_ERROR',
        message: error.message || 'Failed to fetch campaigns',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to fetch campaigns', correlationId },
      { status: statusCode }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CAMPAIGN_CREATE, session.permissions)) {
      return NextResponse.json(
        { error: 'Forbidden: Insufficient permissions to create campaigns' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));

    if (!body.name || !body.agentId) {
      return NextResponse.json(
        { error: 'Campaign name and assigned agent are required' },
        { status: 400 }
      );
    }

    const campaign = await campaignService.createCampaign({
      organizationId: session.organizationId,
      name: body.name,
      agentId: body.agentId,
      scheduleType: body.scheduleType,
      startTime: body.startTime,
      endTime: body.endTime,
      callingDays: body.callingDays,
      dailyStartTime: body.dailyStartTime,
      dailyEndTime: body.dailyEndTime,
      concurrencyLimit: body.concurrencyLimit,
      retryLimit: body.retryLimit,
      maxAttemptsPerLead: body.maxAttemptsPerLead,
      retryDelayMinutes: body.retryDelayMinutes,
      retryOnUnanswered: body.retryOnUnanswered,
      retryOnBusy: body.retryOnBusy,
      retryOnFailed: body.retryOnFailed,
      config: body.config,
      actorUserId: session.userId,
    });

    return NextResponse.json({
      success: true,
      campaign,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isClientError =
      error.message?.includes('required') ||
      error.message?.includes('not found') ||
      error.message?.includes('outside');
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : isClientError ? 400 : 500);

    const correlationId = structuredLogger.logServerError(
      {
        route: request.nextUrl?.pathname || '/api/campaigns',
        method: request.method,
        category: 'DATABASE',
        errorCode: isClientError ? 'CAMPAIGN_VALIDATION_ERROR' : 'CREATE_CAMPAIGN_ERROR',
        message: error.message || 'Failed to create campaign',
      },
      error
    );

    return NextResponse.json(
      { error: error.message || 'Failed to create campaign', correlationId },
      { status: statusCode }
    );
  }
}
