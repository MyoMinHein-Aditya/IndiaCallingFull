import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const { searchParams } = new URL(request.url);

    const status = searchParams.get('status');
    const qualification = searchParams.get('qualification');
    const campaignId = searchParams.get('campaignId');
    const agentId = searchParams.get('agentId');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);

    let query = `
      SELECT cr.id, cr.organization_id, cr.campaign_id, cr.agent_id, cr.lead_id,
             cr.bolna_execution_id, cr.direction, cr.call_type, cr.status, cr.sync_status,
             cr.recipient_phone, cr.caller_phone, cr.start_time, cr.end_time,
             cr.duration_seconds, cr.billable_seconds, cr.billable_amount_inr,
             cr.provider_cost, cr.provider_metadata, cr.recording_url,
             cr.transcript_text, cr.summary, cr.extraction_data,
             cr.qualification_status, cr.termination_reason, cr.sentiment, cr.intent, cr.created_at,
             a.name as agent_name, l.full_name as lead_name, c.name as campaign_name
      FROM public.call_records cr
      LEFT JOIN public.agents a ON cr.agent_id = a.id
      LEFT JOIN public.leads l ON cr.lead_id = l.id
      LEFT JOIN public.campaigns c ON cr.campaign_id = c.id
      WHERE cr.organization_id = $1
    `;
    const params: any[] = [session.organizationId];

    if (status) {
      params.push(status);
      query += ` AND cr.status = $${params.length}`;
    }

    if (qualification) {
      params.push(qualification);
      query += ` AND cr.qualification_status = $${params.length}`;
    }

    if (campaignId) {
      params.push(campaignId);
      query += ` AND cr.campaign_id = $${params.length}`;
    }

    if (agentId) {
      params.push(agentId);
      query += ` AND cr.agent_id = $${params.length}`;
    }

    query += ` ORDER BY cr.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const [callsRes, totalRes] = await Promise.all([
      db.query(query, params),
      db.query(
        `SELECT COUNT(*)::int as total FROM public.call_records WHERE organization_id = $1`,
        [session.organizationId]
      ),
    ]);

    return NextResponse.json({
      success: true,
      total: totalRes.rows[0]?.total || 0,
      calls: callsRes.rows.map((row) => ({
        ...row,
        maskedPhone: telecomCompliance.maskPhone(row.recipient_phone),
        billableAmountInr: parseFloat(row.billable_amount_inr || '0'),
      })),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch calls' },
      { status: 500 }
    );
  }
}
