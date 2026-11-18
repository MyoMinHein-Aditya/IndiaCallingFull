import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignService } from '@/lib/services/campaignService';
import { leadService } from '@/lib/services/leadService';
import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId } = await params;
    const { searchParams } = new URL(request.url);

    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);
    const temperature = searchParams.get('temperature');
    const qualified = searchParams.get('qualified');
    const search = searchParams.get('search');

    // Fetch aggregate intelligence summary for this campaign
    const summaryRes = await db.query(
      `SELECT 
         COUNT(*)::int as total_leads,
         COUNT(CASE WHEN ai_analysis_status = 'COMPLETED' THEN 1 END)::int as total_analyzed,
         COUNT(CASE WHEN lead_temperature = 'HOT' THEN 1 END)::int as hot_leads,
         COUNT(CASE WHEN lead_temperature = 'WARM' THEN 1 END)::int as warm_leads,
         COUNT(CASE WHEN lead_temperature = 'COLD' THEN 1 END)::int as cold_leads,
         COUNT(CASE WHEN lead_temperature = 'UNCLASSIFIED' OR lead_temperature IS NULL THEN 1 END)::int as unclassified_leads,
         COUNT(CASE WHEN lead_temperature IN ('HOT', 'WARM') OR qualification_status IN ('HOT', 'WARM', 'QUALIFIED') THEN 1 END)::int as qualified_leads,
         COUNT(CASE WHEN status IN ('NEW', 'QUEUED') THEN 1 END)::int as pending_leads,
         COUNT(CASE WHEN status = 'FAILED' OR ai_analysis_status = 'FAILED' THEN 1 END)::int as failed_leads
       FROM public.leads
       WHERE campaign_id = $1 AND organization_id = $2`,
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

    // Build filter query
    let queryConditions = `campaign_id = $1 AND organization_id = $2`;
    const queryParams: any[] = [campaignId, session.organizationId];

    if (temperature) {
      queryParams.push(temperature.toUpperCase());
      queryConditions += ` AND lead_temperature = $${queryParams.length}`;
    }

    if (qualified !== null && qualified !== undefined && qualified !== '') {
      if (qualified === 'true') {
        queryConditions += ` AND (lead_temperature IN ('HOT', 'WARM') OR qualification_status IN ('HOT', 'WARM', 'QUALIFIED'))`;
      } else {
        queryConditions += ` AND (lead_temperature NOT IN ('HOT', 'WARM') AND qualification_status NOT IN ('HOT', 'WARM', 'QUALIFIED'))`;
      }
    }

    if (search && search.trim()) {
      queryParams.push(`%${search.trim().toLowerCase()}%`);
      const pIdx = queryParams.length;
      queryConditions += ` AND (
        LOWER(full_name) LIKE $${pIdx} OR 
        phone_e164 LIKE $${pIdx} OR 
        LOWER(COALESCE(company, '')) LIKE $${pIdx} OR 
        LOWER(COALESCE(location, '')) LIKE $${pIdx} OR
        LOWER(COALESCE(email, '')) LIKE $${pIdx}
      )`;
    }

    const countRes = await db.query(
      `SELECT COUNT(*)::int as total FROM public.leads WHERE ${queryConditions}`,
      queryParams
    );
    const total = countRes.rows[0]?.total || 0;

    queryParams.push(limit, offset);
    const res = await db.query(
      `SELECT id, organization_id, campaign_id, full_name, phone_e164, email, status, qualification_status,
              company, location, assigned_sales_rep, lead_temperature, ai_confidence,
              recommended_next_action, follow_up_required, follow_up_status,
              ai_analysis, last_analyzed_call_id, ai_analysis_status,
              consent_status, call_attempts, last_dispatched_at, source,
              notes, custom_message, dynamic_variables, metadata, created_at, updated_at
       FROM public.leads
       WHERE ${queryConditions}
       ORDER BY 
         CASE lead_temperature 
           WHEN 'HOT' THEN 1 
           WHEN 'WARM' THEN 2 
           WHEN 'COLD' THEN 3 
           ELSE 4 
         END ASC,
         created_at DESC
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
      leads: res.rows.map((lead) => ({
        ...lead,
        maskedPhone: telecomCompliance.maskPhone(lead.phone_e164),
      })),
    });
  } catch (error: any) {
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

    if (!hasPermission(session.role, PERMISSIONS.CAMPAIGN_UPDATE, session.permissions)) {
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

    if (!hasPermission(session.role, PERMISSIONS.CAMPAIGN_UPDATE, session.permissions)) {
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
    const isNotFound = error.message?.includes('not found');
    return NextResponse.json(
      { error: error.message || 'Failed to remove lead from campaign' },
      { status: isNotFound ? 404 : 500 }
    );
  }
}
