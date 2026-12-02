import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { salespersonService } from '@/lib/services/salespersonService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const { id } = await params;

    const salesperson = await salespersonService.getSalespersonById(id, session.organizationId);
    if (!salesperson) {
      return NextResponse.json({ error: 'Salesperson not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, salesperson });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: statusCode });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.CAMPAIGN_UPDATE);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const updated = await salespersonService.updateSalesperson(id, session.organizationId, body);

    return NextResponse.json({ success: true, salesperson: updated });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    if (/not found/i.test(error?.message || '')) {
      return NextResponse.json({ error: 'Salesperson not found' }, { status: 404 });
    }
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: `/api/salespeople/${(await params).id}`,
        method: 'PATCH',
        category: 'DATABASE',
        errorCode: 'UPDATE_SALESPERSON_ERROR',
        message: error.message || 'Failed to update salesperson',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to update salesperson', correlationId },
      { status: statusCode }
    );
  }
}

export const PUT = PATCH;
