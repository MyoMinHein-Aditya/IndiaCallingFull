import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { complianceService } from '@/lib/services/complianceService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const { searchParams } = new URL(request.url);

    const phone = searchParams.get('phone') || undefined;
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    const result = await complianceService.listConsentRecords({
      organizationId: session.organizationId,
      phone,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('List consent records error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to list consent records' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const body = await request.json();

    const { phone, consentStatus, consentSource, consentScope, proofReference, leadId } = body;
    if (!phone || !consentStatus || !consentSource) {
      return NextResponse.json(
        { error: 'phone, consentStatus, and consentSource are required' },
        { status: 400 }
      );
    }

    const record = await complianceService.recordConsent({
      organizationId: session.organizationId,
      phone,
      consentStatus,
      consentSource,
      consentScope,
      proofReference,
      leadId,
      actorUserId: session.userId,
    });

    return NextResponse.json({
      success: true,
      message: 'Consent record logged successfully',
      record,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Record consent error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to record consent artifact' },
      { status: 500 }
    );
  }
}
