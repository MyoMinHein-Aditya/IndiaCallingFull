import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignService } from '@/lib/services/campaignService';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const campaigns = await campaignService.listCampaigns(session.organizationId);

    return NextResponse.json({
      success: true,
      campaigns,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch campaigns' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!hasPermission(session.role, PERMISSIONS.CAMPAIGN_CREATE, session.permissions)) {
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
    const isClientError =
      error.message?.includes('required') ||
      error.message?.includes('not found') ||
      error.message?.includes('outside');

    return NextResponse.json(
      { error: error.message || 'Failed to create campaign' },
      { status: isClientError ? 400 : 500 }
    );
  }
}
