import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { complianceService } from '@/lib/services/complianceService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const settings = await complianceService.getSettings(session.organizationId);

    return NextResponse.json({
      success: true,
      settings,
      disclaimer: complianceService.REGULATORY_DISCLAIMER,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Get compliance settings error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to fetch compliance settings' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.ORG_MANAGE_PROFILE);
    const body = await request.json();

    const updated = await complianceService.updateSettings(
      session.organizationId,
      body,
      session.userId
    );

    return NextResponse.json({
      success: true,
      message: 'Compliance settings updated successfully',
      settings: updated,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    // Safeguard violation returns 422
    if (err.message?.includes('Mandatory Legal Safeguard')) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    console.error('Update compliance settings error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to update compliance settings' },
      { status: 500 }
    );
  }
}
