import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { leadScoringService } from '@/lib/services/leadScoringService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const config = await leadScoringService.getConfig(session.organizationId);

    return NextResponse.json({
      success: true,
      config,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const status = getAuthErrorStatus(err) || 500;
    return NextResponse.json(
      { error: err.message || 'Failed to fetch lead scoring configuration' },
      { status }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_IMPORT);
    const body = await request.json();

    if (body?.action === 'reset') {
      const resetConfig = await leadScoringService.resetToTemplate(session.organizationId);
      const recalculation = await leadScoringService.recalculateLeads(
        session.organizationId,
        session.userId
      );

      return NextResponse.json({
        success: true,
        message: `Scoring criteria reset to ${resetConfig.industry || 'Industry'} vertical template. Recalculated ${recalculation.processed} leads.`,
        config: resetConfig,
        recalculation,
      });
    }

    if (!body || !Array.isArray(body.criteria)) {
      return NextResponse.json(
        { error: 'Invalid payload: criteria array is required' },
        { status: 400 }
      );
    }

    const saved = await leadScoringService.saveConfig(session.organizationId, {
      criteria: body.criteria,
      hotThreshold: body.hotThreshold,
      warmThreshold: body.warmThreshold,
      coldThreshold: body.coldThreshold,
    });

    // Automatically recalculate all existing leads using the newly persisted configuration
    const recalculation = await leadScoringService.recalculateLeads(
      session.organizationId,
      session.userId
    );

    return NextResponse.json({
      success: true,
      message: `Lead scoring configuration saved (v${saved.version}). Recalculated ${recalculation.processed} leads (${recalculation.hotCount} Hot, ${recalculation.warmCount} Warm, ${recalculation.coldCount} Cold).`,
      config: saved,
      recalculation,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const status = getAuthErrorStatus(err) || 400;
    return NextResponse.json(
      { error: err.message || 'Failed to save lead scoring configuration' },
      { status }
    );
  }
}
