import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignService } from '@/lib/services/campaignService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId } = await params;

    const reconciledCount = await campaignService.reconcileCampaignCalls(
      campaignId,
      session.organizationId
    );

    return NextResponse.json({
      success: true,
      reconciledCount,
      message: `Reconciled ${reconciledCount} call(s) with provider`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to reconcile campaign calls' },
      { status: 500 }
    );
  }
}
