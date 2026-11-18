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

    const countRes = await db.query(
      `SELECT COUNT(*)::int as total FROM public.leads WHERE campaign_id = $1 AND organization_id = $2`,
      [campaignId, session.organizationId]
    );
    const total = countRes.rows[0]?.total || 0;

    const res = await db.query(
      `SELECT id, organization_id, campaign_id, full_name, phone_e164, email, status, qualification_status,
              consent_status, call_attempts, last_dispatched_at, source,
              notes, custom_message, dynamic_variables, metadata, created_at, updated_at
       FROM public.leads
       WHERE campaign_id = $1 AND organization_id = $2
       ORDER BY created_at DESC
       LIMIT $3 OFFSET $4`,
      [campaignId, session.organizationId, limit, offset]
    );

    return NextResponse.json({
      success: true,
      total,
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
