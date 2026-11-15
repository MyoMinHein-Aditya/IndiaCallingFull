import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { campaignService } from '@/lib/services/campaignService';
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

    const res = await db.query(
      `SELECT id, full_name, phone_e164, email, status, qualification_status,
              consent_status, call_attempts, last_dispatched_at, source, created_at
       FROM public.leads
       WHERE campaign_id = $1 AND organization_id = $2
       ORDER BY created_at DESC`,
      [campaignId, session.organizationId]
    );

    return NextResponse.json({
      success: true,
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
    const { leadIds = [] } = body;

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ error: 'leadIds array is required' }, { status: 400 });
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
