import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignService } from '@/lib/services/campaignService';
import { leadService } from '@/lib/services/leadService';
import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.CAMPAIGN_VIEW);
    const { id: campaignId } = await params;
    const { searchParams } = new URL(request.url);

    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);
    const temperature = searchParams.get('temperature');
    const qualified = searchParams.get('qualified');
    const search = searchParams.get('search');

    // 1. Reconcile on-the-fly: sync any analyzed calls from call_records to leads in this campaign
    try {
      await db.query(
        `UPDATE public.leads l
         SET 
           lead_temperature = CASE 
             WHEN c.qualification_status IN ('HOT', 'WARM', 'COLD') THEN c.qualification_status
             ELSE l.lead_temperature
           END,
           qualification_status = CASE 
             WHEN c.qualification_status IN ('HOT', 'WARM', 'COLD') THEN c.qualification_status
             ELSE l.qualification_status
           END,
           ai_analysis_status = CASE 
             WHEN c.qualification_status IN ('HOT', 'WARM', 'COLD') OR c.summary IS NOT NULL THEN 'COMPLETED'
             ELSE l.ai_analysis_status
           END,
           last_analyzed_call_id = COALESCE(l.last_analyzed_call_id, c.id),
           updated_at = NOW()
         FROM public.call_records c
         WHERE l.campaign_id = $1 
           AND l.organization_id = $2
           AND c.campaign_id = l.campaign_id
           AND c.organization_id = l.organization_id
           AND (c.lead_id = l.id OR c.recipient_phone = l.phone_e164)
           AND (c.qualification_status IN ('HOT', 'WARM', 'COLD') OR c.summary IS NOT NULL)
           AND (l.lead_temperature IS NULL OR l.lead_temperature = 'UNCLASSIFIED' OR l.last_analyzed_call_id IS NULL)`,
        [campaignId, session.organizationId]
      );
    } catch (reconcileErr) {
      console.warn('[GET /api/campaigns/leads] Lead reconciliation notice:', reconcileErr);
    }

    // 2. Fetch aggregate intelligence summary for this campaign with correlated call_records
    const summaryRes = await db.query(
      `SELECT 
         COUNT(*)::int as total_leads,
         COUNT(CASE WHEN l.ai_analysis_status = 'COMPLETED' OR l.lead_temperature IN ('HOT', 'WARM', 'COLD') OR c.summary IS NOT NULL THEN 1 END)::int as total_analyzed,
         COUNT(CASE WHEN l.lead_temperature = 'HOT' OR (l.lead_temperature IS NULL AND c.qualification_status = 'HOT') THEN 1 END)::int as hot_leads,
         COUNT(CASE WHEN l.lead_temperature = 'WARM' OR (l.lead_temperature IS NULL AND c.qualification_status = 'WARM') THEN 1 END)::int as warm_leads,
         COUNT(CASE WHEN l.lead_temperature = 'COLD' OR (l.lead_temperature IS NULL AND c.qualification_status = 'COLD') THEN 1 END)::int as cold_leads,
         COUNT(CASE WHEN (l.lead_temperature = 'UNCLASSIFIED' OR l.lead_temperature IS NULL) AND (c.qualification_status IS NULL OR c.qualification_status NOT IN ('HOT', 'WARM', 'COLD')) THEN 1 END)::int as unclassified_leads,
         COUNT(CASE WHEN l.lead_temperature IN ('HOT', 'WARM') OR c.qualification_status IN ('HOT', 'WARM') OR l.qualification_status IN ('HOT', 'WARM', 'QUALIFIED') THEN 1 END)::int as qualified_leads,
         COUNT(CASE WHEN l.status IN ('NEW', 'QUEUED') THEN 1 END)::int as pending_leads,
         COUNT(CASE WHEN l.status = 'FAILED' OR l.ai_analysis_status = 'FAILED' THEN 1 END)::int as failed_leads
       FROM public.leads l
       LEFT JOIN LATERAL (
         SELECT cr.id, cr.status, cr.summary, cr.qualification_status
         FROM public.call_records cr
         WHERE cr.organization_id = l.organization_id
           AND (cr.lead_id = l.id OR (cr.campaign_id = l.campaign_id AND cr.recipient_phone = l.phone_e164))
         ORDER BY cr.created_at DESC
         LIMIT 1
       ) c ON true
       WHERE l.campaign_id = $1 AND l.organization_id = $2`,
      [campaignId, session.organizationId]
    );

    const summary = summaryRes.rows[0] || {
      total_leads: 0,
      total_analyzed: 0,
      hot_leads: 0,
      warm_leads: 0,
      cold_leads: 0,
      unclassified_leads: 0,
      qualified_leads: 0,
      pending_leads: 0,
      failed_leads: 0,
    };

    // 3. Build filter query
    let queryConditions = `l.campaign_id = $1 AND l.organization_id = $2`;
    const queryParams: any[] = [campaignId, session.organizationId];

    if (temperature) {
      queryParams.push(temperature.toUpperCase());
      queryConditions += ` AND (l.lead_temperature = $${queryParams.length} OR (l.lead_temperature IS NULL AND c.qualification_status = $${queryParams.length}))`;
    }

    if (qualified !== null && qualified !== undefined && qualified !== '') {
      if (qualified === 'true') {
        queryConditions += ` AND (l.lead_temperature IN ('HOT', 'WARM') OR c.qualification_status IN ('HOT', 'WARM') OR l.qualification_status IN ('HOT', 'WARM', 'QUALIFIED'))`;
      } else {
        queryConditions += ` AND (COALESCE(l.lead_temperature, c.qualification_status, 'UNCLASSIFIED') NOT IN ('HOT', 'WARM') AND l.qualification_status NOT IN ('HOT', 'WARM', 'QUALIFIED'))`;
      }
    }

    if (search && search.trim()) {
      queryParams.push(`%${search.trim().toLowerCase()}%`);
      const pIdx = queryParams.length;
      queryConditions += ` AND (
        LOWER(l.full_name) LIKE $${pIdx} OR 
        l.phone_e164 LIKE $${pIdx} OR 
        LOWER(COALESCE(l.company, '')) LIKE $${pIdx} OR 
        LOWER(COALESCE(l.location, '')) LIKE $${pIdx} OR
        LOWER(COALESCE(l.email, '')) LIKE $${pIdx}
      )`;
    }

    const countRes = await db.query(
      `SELECT COUNT(*)::int as total
       FROM public.leads l
       LEFT JOIN LATERAL (
         SELECT cr.id, cr.status, cr.summary, cr.qualification_status
         FROM public.call_records cr
         WHERE cr.organization_id = l.organization_id
           AND (cr.lead_id = l.id OR (cr.campaign_id = l.campaign_id AND cr.recipient_phone = l.phone_e164))
         ORDER BY cr.created_at DESC
         LIMIT 1
       ) c ON true
       WHERE ${queryConditions}`,
      queryParams
    );
    const total = countRes.rows[0]?.total || 0;

    queryParams.push(limit, offset);
    const res = await db.query(
      `SELECT 
         l.id, l.organization_id, l.campaign_id, l.full_name, l.phone_e164, l.email, l.status, l.qualification_status,
         l.company, l.location, l.assigned_sales_rep, l.lead_temperature, l.ai_confidence,
         l.recommended_next_action, l.follow_up_required, l.follow_up_status,
         l.ai_analysis, l.last_analyzed_call_id, l.ai_analysis_status,
         l.consent_status, l.call_attempts, l.last_dispatched_at, l.source,
         l.notes, l.custom_message, l.dynamic_variables, l.metadata, l.created_at, l.updated_at,
         c.id AS latest_call_id,
         c.status AS latest_call_status,
         c.duration_seconds AS latest_call_duration,
         c.summary AS call_summary,
         c.qualification_status AS call_qualification_status,
         c.created_at AS call_created_at
       FROM public.leads l
       LEFT JOIN LATERAL (
         SELECT cr.id, cr.status, cr.duration_seconds, cr.summary, cr.qualification_status, cr.created_at
         FROM public.call_records cr
         WHERE cr.organization_id = l.organization_id
           AND (cr.lead_id = l.id OR (cr.campaign_id = l.campaign_id AND cr.recipient_phone = l.phone_e164))
         ORDER BY cr.created_at DESC
         LIMIT 1
       ) c ON true
       WHERE ${queryConditions}
       ORDER BY 
         CASE COALESCE(l.lead_temperature, c.qualification_status)
           WHEN 'HOT' THEN 1 
           WHEN 'WARM' THEN 2 
           WHEN 'COLD' THEN 3 
           ELSE 4 
         END ASC,
         l.created_at DESC
       LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
      queryParams
    );

    return NextResponse.json({
      success: true,
      total,
      summary: {
        totalLeads: parseInt(summary.total_leads, 10),
        totalAnalyzed: parseInt(summary.total_analyzed, 10),
        hotLeads: parseInt(summary.hot_leads, 10),
        warmLeads: parseInt(summary.warm_leads, 10),
        coldLeads: parseInt(summary.cold_leads, 10),
        unclassifiedLeads: parseInt(summary.unclassified_leads, 10),
        qualifiedLeads: parseInt(summary.qualified_leads, 10),
        pendingLeads: parseInt(summary.pending_leads, 10),
        failedLeads: parseInt(summary.failed_leads, 10),
      },
      leads: res.rows.map((row) => {
        const resolvedTemp = (row.lead_temperature && row.lead_temperature !== 'UNCLASSIFIED'
          ? row.lead_temperature
          : row.call_qualification_status) || 'UNCLASSIFIED';

        const narrativeSummary = row.call_summary || 
          row.ai_analysis?.conversation_analysis?.summary || 
          row.ai_analysis?.summary || 
          row.ai_analysis?.callSummary || 
          null;

        return {
          ...row,
          lead_temperature: resolvedTemp,
          call_summary: narrativeSummary,
          latest_call_status: row.latest_call_status || null,
          latest_call_id: row.latest_call_id || row.last_analyzed_call_id || null,
          maskedPhone: telecomCompliance.maskPhone(row.phone_e164),
        };
      }),
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    return NextResponse.json(
      { error: error.message || 'Failed to fetch campaign leads' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId } = await params;

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CAMPAIGN_UPDATE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));

    // Support Excel (.xlsx / .xls) bulk import directly in campaign leads route
    const excelData = body.base64File || body.fileContent || body.excelContent || body.workbook;
    if (excelData) {
      const excelResult = await leadService.importLeadsFromWorkbook(
        session.organizationId,
        excelData,
        {
          campaignId,
          confirmConsent: Boolean(body.confirmConsent ?? true),
          consentSource: body.consentSource || 'CAMPAIGN_EXCEL_IMPORT',
          skipDuplicates: body.skipDuplicates !== false,
          source: body.source || 'CAMPAIGN_EXCEL_IMPORT',
        },
        session.userId
      );

      return NextResponse.json({
        success: true,
        ...excelResult,
      });
    }

    // Support CSV bulk import directly in campaign leads route
    if (body.csvContent) {
      const csvResult = await leadService.importLeadsFromCsv(
        session.organizationId,
        body.csvContent,
        {
          campaignId,
          confirmConsent: Boolean(body.confirmConsent ?? true),
          consentSource: body.consentSource || 'CAMPAIGN_CSV_IMPORT',
          skipDuplicates: body.skipDuplicates !== false,
          source: body.source || 'CAMPAIGN_CSV_IMPORT',
        },
        session.userId
      );

      return NextResponse.json({
        success: true,
        ...csvResult,
      });
    }

    const { leadIds = [] } = body;

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ error: 'leadIds array or csvContent is required' }, { status: 400 });
    }

    const result = await campaignService.assignLeads(
      campaignId,
      session.organizationId,
      leadIds,
      session.userId
    );

    return NextResponse.json({
      success: true,
      assignedCount: result.assignedCount,
      message: `Assigned ${result.assignedCount} lead(s) to campaign`,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    return NextResponse.json(
      { error: error.message || 'Failed to assign leads to campaign' },
      { status: isNotFound ? 404 : 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId } = await params;

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CAMPAIGN_UPDATE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const leadId = searchParams.get('leadId');

    if (!leadId) {
      return NextResponse.json({ error: 'leadId query parameter is required' }, { status: 400 });
    }

    await campaignService.unassignLead(campaignId, session.organizationId, leadId, session.userId);

    return NextResponse.json({
      success: true,
      message: 'Lead removed from campaign',
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    return NextResponse.json(
      { error: error.message || 'Failed to remove lead from campaign' },
      { status: isNotFound ? 404 : 500 }
    );
  }
}
