import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { salespersonService } from '@/lib/services/salespersonService';
import { logServerError } from '@/lib/utils/structuredLogger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const { id: leadId } = await params;

    const history = await salespersonService.getHandoffHistory(leadId, session.organizationId);

    return NextResponse.json({
      success: true,
      assignments: history,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch handoff history' },
      { status: statusCode }
    );
  }
}
