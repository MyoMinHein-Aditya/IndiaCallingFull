import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignService } from '@/lib/services/campaignService';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId } = await params;
    const body = await request.json().catch(() => ({}));

    if (!hasPermission(session.role, PERMISSIONS.CAMPAIGN_DISPATCH, session.permissions)) {
      return NextResponse.json(
        { error: 'Forbidden: Insufficient permissions to dispatch campaigns' },
        { status: 403 }
      );
    }

    const result = await campaignService.startOrResumeCampaign({
      campaignId,
      organizationId: session.organizationId,
      bypassCallingHours: Boolean(body.bypassCallingHours),
      dispatchAllEligible: Boolean(body.dispatchAll || body.dispatchAllEligible),
      maxBatchSize: body.maxBatchSize ? Number(body.maxBatchSize) : undefined,
      actorUserId: session.userId,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    const isNotFound = error.message?.includes('not found');
    const isRestricted =
      error.message?.includes('prohibited') ||
      error.message?.includes('outside') ||
      error.message?.includes('disabled under campaign') ||
      error.message?.includes('suspended');

    return NextResponse.json(
      { error: error.message || 'Failed to start campaign' },
      { status: isNotFound ? 404 : isRestricted ? 403 : 500 }
    );
  }
}
