import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignService } from '@/lib/services/campaignService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId } = await params;

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CAMPAIGN_UPDATE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const campaign = await campaignService.cancelCampaign(
      campaignId,
      session.organizationId,
      session.userId
    );

    return NextResponse.json({
      success: true,
      message: 'Campaign cancelled successfully',
      campaign,
    });
  } catch (error: any) {
    const isNotFound = error.message?.includes('not found');
    return NextResponse.json(
      { error: error.message || 'Failed to cancel campaign' },
      { status: isNotFound ? 404 : 500 }
    );
  }
}
