import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { leadService } from '@/lib/services/leadService';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const { id } = await params;

    const lead = await leadService.getLeadById(id, session.organizationId);

    return NextResponse.json({
      success: true,
      lead,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    return NextResponse.json(
      { error: error.message || 'Failed to fetch lead' },
      { status: isNotFound ? 404 : 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const updated = await leadService.updateLead(
      id,
      session.organizationId,
      {
        fullName: body.fullName,
        phone: body.phone,
        email: body.email,
        campaignId: body.campaignId,
        status: body.status,
        qualificationStatus: body.qualificationStatus,
        consentStatus: body.consentStatus,
        consentSource: body.consentSource,
        source: body.source,
        notes: body.notes,
        dynamicVariables: body.dynamicVariables,
        metadata: body.metadata,
        actorUserId: session.userId,
      }
    );

    return NextResponse.json({
      success: true,
      lead: updated,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    const isClientError =
      error.message?.includes('belongs to another lead') ||
      error.message?.includes('Invalid Indian phone');

    return NextResponse.json(
      { error: error.message || 'Failed to update lead' },
      { status: isNotFound ? 404 : isClientError ? 400 : 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_IMPORT);
    const { id } = await params;

    await leadService.deleteLead(id, session.organizationId, session.userId);

    return NextResponse.json({
      success: true,
      message: 'Lead deleted successfully',
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    return NextResponse.json(
      { error: error.message || 'Failed to delete lead' },
      { status: isNotFound ? 404 : 500 }
    );
  }
}
