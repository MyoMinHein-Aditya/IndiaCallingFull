import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { leadScoringService } from '@/lib/services/leadScoringService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const config = await leadScoringService.getConfig(session.organizationId);

    return NextResponse.json({
      success: true,
      config,
    });
  } catch (err: any) {
    const status = getAuthErrorStatus(err) || 500;
    return NextResponse.json(
      { error: err.message || 'Failed to fetch lead scoring configuration' },
      { status }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const body = await request.json();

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

    return NextResponse.json({
      success: true,
      message: 'Lead scoring configuration saved successfully',
      config: saved,
    });
  } catch (err: any) {
    const status = getAuthErrorStatus(err) || 400;
    return NextResponse.json(
      { error: err.message || 'Failed to save lead scoring configuration' },
      { status }
    );
  }
}
