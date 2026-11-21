import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSuperAdminSession(request);
    const { id: organizationId } = await params;
    const body = await request.json().catch(() => ({}));

    const result = await superAdminService.updateOrganization(
      organizationId,
      {
        name: body.name,
        legalName: body.legalName,
        industry: body.industry,
        telephonyRatePerMin: body.telephonyRatePerMin !== undefined ? parseFloat(body.telephonyRatePerMin) : undefined,
        creditLimitInr: body.creditLimitInr !== undefined ? parseFloat(body.creditLimitInr) : undefined,
        supportCategory: body.supportCategory !== undefined ? body.supportCategory : undefined,
      },
      session.userId
    );

    return NextResponse.json(result);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to update organization' },
      { status }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSuperAdminSession(request);
    const { id: organizationId } = await params;
    const body = await request.json().catch(() => ({}));
    const reason = body.reason || 'Terminated by platform super administrator';

    const result = await superAdminService.terminateOrganization(
      organizationId,
      session.userId,
      reason
    );

    return NextResponse.json({ success: true, organization: result });
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to terminate organization' },
      { status }
    );
  }
}
