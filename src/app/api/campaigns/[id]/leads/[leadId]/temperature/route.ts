import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { aiLeadAnalysisService, LeadTemperature } from '@/lib/services/aiLeadAnalysisService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; leadId: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId, leadId } = await params;

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.LEAD_UPDATE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const newTemperature = (body.temperature || '').toUpperCase() as LeadTemperature;
    const reason = body.reason || 'Manual sales manager adjustment';

    const validTemps: LeadTemperature[] = ['HOT', 'WARM', 'COLD', 'UNCLASSIFIED'];
    if (!validTemps.includes(newTemperature)) {
      return NextResponse.json(
        { error: 'Invalid temperature: must be HOT, WARM, COLD, or UNCLASSIFIED' },
        { status: 400 }
      );
    }

    const result = await aiLeadAnalysisService.updateLeadTemperature(
      leadId,
      session.organizationId,
      newTemperature,
      reason,
      session.userId
    );

    return NextResponse.json({
      success: true,
      campaignId,
      ...result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update lead temperature' },
      { status: 500 }
    );
  }
}
