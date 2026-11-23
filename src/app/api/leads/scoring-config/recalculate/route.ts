import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { leadScoringService } from '@/lib/services/leadScoringService';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const result = await leadScoringService.recalculateLeads(
      session.organizationId,
      session.userId
    );

    return NextResponse.json({
      success: true,
      message: `Successfully evaluated ${result.processed} leads. Updated ${result.updated} leads.`,
      result,
    });
  } catch (err: any) {
    const status = getAuthErrorStatus(err) || 500;
    return NextResponse.json(
      { error: err.message || 'Failed to recalculate lead scores' },
      { status }
    );
  }
}
