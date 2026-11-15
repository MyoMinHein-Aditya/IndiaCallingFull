import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { complianceService } from '@/lib/services/complianceService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const settings = await complianceService.getSettings(session.organizationId);

    return NextResponse.json({
      success: true,
      settings,
      disclaimer: complianceService.REGULATORY_DISCLAIMER,
    });
  } catch (err: any) {
    if (err.message?.includes('Unauthorized') || err.message?.includes('session')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
    const session = await requireSession(request);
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
    if (err.message?.includes('Unauthorized') || err.message?.includes('session')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
