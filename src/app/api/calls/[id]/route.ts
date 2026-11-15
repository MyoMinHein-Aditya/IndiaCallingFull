import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id } = await params;

    const res = await db.query(
      `SELECT cr.*, 
              a.id as agent_id, a.name as agent_name, a.primary_language as agent_language,
              l.id as lead_id, l.full_name as lead_name, l.email as lead_email,
              l.status as lead_status, l.qualification_status as lead_qualification,
              l.consent_status as lead_consent,
              c.id as campaign_id, c.name as campaign_name
       FROM public.call_records cr
       LEFT JOIN public.agents a ON cr.agent_id = a.id
       LEFT JOIN public.leads l ON cr.lead_id = l.id
       LEFT JOIN public.campaigns c ON cr.campaign_id = c.id
       WHERE cr.id = $1 AND cr.organization_id = $2`,
      [id, session.organizationId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Call record not found or unauthorized' }, { status: 404 });
    }

    const call = res.rows[0];

    // Parse transcript turns safely
    let transcriptTurns: Array<{ role: string; content: string; time?: string }> = [];
    if (Array.isArray(call.transcript_json) && call.transcript_json.length > 0) {
      transcriptTurns = call.transcript_json.map((turn: any) => ({
        role: turn.role || 'unknown',
        content: turn.content || turn.text || turn.message || '',
        time: turn.time || turn.timestamp || null,
      }));
    } else if (call.transcript_text) {
      // Split lines like "assistant: ..." or "user: ..."
      const lines = call.transcript_text.split('\n');
      transcriptTurns = lines
        .map((l: string) => {
          const colonIdx = l.indexOf(':');
          if (colonIdx > 0 && colonIdx < 15) {
            return {
              role: l.slice(0, colonIdx).trim().toLowerCase(),
              content: l.slice(colonIdx + 1).trim(),
            };
          }
          return { role: 'transcript', content: l.trim() };
        })
        .filter((t: any) => t.content.length > 0);
    }

    // Sanitize provider metadata to never leak credentials, bearer tokens, or internal URLs
    const rawMeta = call.provider_metadata || {};
    const safeProviderMetadata = {
      carrier: rawMeta.carrier || null,
      provider: rawMeta.provider || 'Voice Gateway',
      call_type: rawMeta.call_type || call.call_type || 'OUTBOUND',
      hangup_reason: rawMeta.telephony_data?.hangup_reason || call.termination_reason || null,
      hangup_by: rawMeta.telephony_data?.hangup_by || null,
      latency: rawMeta.latency_data || null,
      failure_reason: call.status === 'FAILED' ? (call.termination_reason || 'Call failed at telephony network layer') : null,
    };

    return NextResponse.json({
      success: true,
      call: {
        id: call.id,
        organizationId: call.organization_id,
        bolnaExecutionId: call.bolna_execution_id,
        direction: call.direction,
        callType: call.call_type,
        status: call.status,
        syncStatus: call.sync_status || 'PENDING',
        recipientPhone: telecomCompliance.maskPhone(call.recipient_phone),
        rawPhoneE164: call.recipient_phone,
        callerPhone: call.caller_phone,
        startTime: call.start_time,
        endTime: call.end_time,
        durationSeconds: call.duration_seconds || 0,
        billableSeconds: call.billable_seconds || 0,
        billableAmountInr: parseFloat(call.billable_amount_inr || '0'),
        recordingUrl: call.recording_url,
        hasRecording: Boolean(call.recording_url),
        transcriptText: call.transcript_text,
        transcriptTurns,
        summary: call.summary,
        sentiment: call.sentiment || null,
        intent: call.intent || null,
        qualificationStatus: call.qualification_status || 'UNKNOWN',
        extractionData: call.extraction_data || {},
        terminationReason: call.termination_reason,
        providerMetadata: safeProviderMetadata,
        createdAt: call.created_at,
        updatedAt: call.updated_at,
        lead: call.lead_id
          ? {
              id: call.lead_id,
              name: call.lead_name,
              email: call.lead_email,
              status: call.lead_status,
              qualificationStatus: call.lead_qualification,
              consentStatus: call.lead_consent,
            }
          : null,
        agent: call.agent_id
          ? {
              id: call.agent_id,
              name: call.agent_name,
              primaryLanguage: call.agent_language,
            }
          : null,
        campaign: call.campaign_id
          ? {
              id: call.campaign_id,
              name: call.campaign_name,
            }
          : null,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch call details' },
      { status: 500 }
    );
  }
}
