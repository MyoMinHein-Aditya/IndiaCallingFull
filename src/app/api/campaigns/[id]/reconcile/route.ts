import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { campaignSequentialQueueService } from '@/lib/services/campaignSequentialQueueService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.CAMPAIGN_UPDATE);
    const { id: campaignId } = await params;

    const result = await campaignSequentialQueueService.reconcileAndAdvance(
      campaignId,
      session.organizationId
    );

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    return NextResponse.json(
      { error: error.message || 'Failed to reconcile campaign calls' },
      { status: 500 }
    );
  }
}
