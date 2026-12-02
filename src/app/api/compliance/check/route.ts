import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { complianceService } from '@/lib/services/complianceService';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const body = await request.json();

    const { phone, category } = body;
    if (!phone) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    const result = await complianceService.checkCallingEligibility(
      session.organizationId,
      phone,
      category
    );

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    if (err.message?.includes('Unauthorized') || err.message?.includes('session')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('Check calling eligibility error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to check calling eligibility' },
      { status: 500 }
    );
  }
}
