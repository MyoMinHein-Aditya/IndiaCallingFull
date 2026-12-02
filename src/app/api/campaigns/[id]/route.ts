import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignService } from '@/lib/services/campaignService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.CAMPAIGN_VIEW);
    const { id } = await params;

    const details = await campaignService.getCampaignDetails(id, session.organizationId);

    return NextResponse.json({
      success: true,
      ...details,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    return NextResponse.json(
      { error: error.message || 'Failed to fetch campaign' },
      { status: isNotFound ? 404 : 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id } = await params;

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CAMPAIGN_UPDATE, session.permissions)) {
      return NextResponse.json(
        { error: 'Forbidden: Insufficient permissions to edit campaigns' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));

    const updated = await campaignService.updateCampaign(
      id,
      session.organizationId,
      {
        name: body.name,
        agentId: body.agentId,
        status: body.status,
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
      }
    );

    return NextResponse.json({
      success: true,
      campaign: updated,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    const isClientError = error.message?.includes('does not belong');

    return NextResponse.json(
      { error: error.message || 'Failed to update campaign' },
      { status: isNotFound ? 404 : isClientError ? 400 : 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id } = await params;

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CAMPAIGN_UPDATE, session.permissions)) {
      return NextResponse.json(
        { error: 'Forbidden: Insufficient permissions to delete campaigns' },
        { status: 403 }
      );
    }

    await campaignService.deleteCampaign(id, session.organizationId);

    return NextResponse.json({
      success: true,
      message: 'Campaign deleted successfully',
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    return NextResponse.json(
      { error: error.message || 'Failed to delete campaign' },
      { status: isNotFound ? 404 : 500 }
    );
  }
}
