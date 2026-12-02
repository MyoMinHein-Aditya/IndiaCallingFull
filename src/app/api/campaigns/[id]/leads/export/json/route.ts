import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { db } from '@/lib/db/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_EXPORT);
    const { id: campaignId } = await params;

    // Verify campaign belongs to tenant
    const campRes = await db.query(
      `SELECT id, name, organization_id FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
      [campaignId, session.organizationId]
    );

    if (campRes.rowCount === 0) {
      return NextResponse.json({ error: 'Campaign not found or unauthorized' }, { status: 404 });
    }

    const campaign = campRes.rows[0];

    // Fetch leads and their latest call records for this campaign
    const leadsRes = await db.query(
      `SELECT 
         l.id as lead_id,
         l.full_name,
         l.phone_e164,
         l.email,
         l.company,
         l.location,
         l.lead_temperature,
         l.ai_confidence,
         l.qualification_status,
         l.recommended_next_action,
         l.follow_up_required,
         l.follow_up_status,
         l.ai_analysis,
         l.last_analyzed_call_id,
         cr.id as call_id,
         cr.created_at as call_timestamp,
         cr.duration_seconds as call_duration,
         cr.recording_url as call_recording_url
       FROM public.leads l
       LEFT JOIN public.call_records cr ON l.last_analyzed_call_id = cr.id
       WHERE l.campaign_id = $1 AND l.organization_id = $2
       ORDER BY 
         CASE l.lead_temperature 
           WHEN 'HOT' THEN 1 
           WHEN 'WARM' THEN 2 
           WHEN 'COLD' THEN 3 
           ELSE 4 
         END ASC,
         l.created_at DESC`,
      [campaignId, session.organizationId]
    );

    const leads = leadsRes.rows.map((row) => {
      const rawAi = row.ai_analysis || {};
      const conv = rawAi.conversation_analysis || {};
      const interest = rawAi.interest || {};
      const sales = rawAi.sales || {};

      const isQualified =
        ['HOT', 'WARM'].includes(row.lead_temperature) ||
        ['HOT', 'WARM', 'QUALIFIED'].includes(row.qualification_status) ||
        Boolean(rawAi.lead_qualified);

      return {
        lead_id: row.lead_id,
        name: row.full_name,
        phone: row.phone_e164,
        email: row.email || null,
        company: row.company || rawAi.customer?.company || null,
        location: row.location || rawAi.customer?.location || null,
        qualification: {
          status: row.lead_temperature || 'UNCLASSIFIED',
          confidence: parseFloat(row.ai_confidence || '0.00'),
          is_qualified: isQualified,
        },
        interest: {
          primary_intent: interest.primary_intent || interest.product_or_service || null,
          specific_use_case: interest.specific_use_case || (Array.isArray(interest.requirements) ? interest.requirements.join(', ') : null),
          budget: interest.budget_mentioned || interest.budget || null,
          timeline: interest.timeline || null,
        },
        conversation_summary: conv.summary || '',
        key_objections: conv.key_objections || conv.objections || [],
        buying_signals: conv.buying_signals || [],
        recommended_next_action: row.recommended_next_action || sales.recommended_next_action || '',
        follow_up: {
          required: Boolean(row.follow_up_required ?? sales.follow_up_required ?? false),
          status: row.follow_up_status || 'PENDING',
          notes: sales.follow_up_notes || '',
        },
        last_call: row.call_id
          ? {
              call_id: row.call_id,
              timestamp: row.call_timestamp,
              duration_seconds: row.call_duration || 0,
              recording_url: row.call_recording_url || null,
            }
          : null,
      };
    });

    const exportData = {
      export_metadata: {
        organization_id: session.organizationId,
        campaign_id: campaign.id,
        campaign_name: campaign.name,
        total_leads: leads.length,
        generated_at: new Date().toISOString(),
      },
      leads,
    };

    const filename = `campaign-${campaign.id}-leads.json`;
    return new NextResponse(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    return NextResponse.json(
      { error: error.message || 'Failed to export campaign leads JSON' },
      { status: 500 }
    );
  }
}
