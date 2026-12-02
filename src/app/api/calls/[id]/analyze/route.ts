import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { aiLeadAnalysisService } from '@/lib/services/aiLeadAnalysisService';
import { callHistoryService } from '@/lib/services/callHistoryService';
import { db } from '@/lib/db/db';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const { id: callId } = await params;

    // Verify call ownership for this organization
    const callRes = await db.query(
      `SELECT id, organization_id, transcript_text, status FROM public.call_records WHERE id = $1 AND organization_id = $2`,
      [callId, session.organizationId]
    );

    if (callRes.rowCount === 0) {
      return NextResponse.json(
        { error: 'Call record not found or unauthorized' },
        { status: 404 }
      );
    }

    // Force re-analysis with Groq
    const result = await aiLeadAnalysisService.analyzeCallTranscript(callId, { force: true });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'AI Transcript Analysis failed' },
        { status: 502 }
      );
    }

    // Fetch refreshed call details view
    const updatedCall = await callHistoryService.getCallDetails(callId, session.organizationId);

    return NextResponse.json({
      success: true,
      message: 'Call transcript processed via Leads module pipeline',
      leadId: result.leadId,
      score: result.score,
      leadTemperature: result.leadTemperature,
      extraction: result.extraction,
      evaluation: result.evaluation,
      call: updatedCall,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'AI Transcript Analysis failed' },
      { status }
    );
  }
}
