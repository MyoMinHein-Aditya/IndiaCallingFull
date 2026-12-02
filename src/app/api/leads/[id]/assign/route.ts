import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { salespersonService } from '@/lib/services/salespersonService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const { id: leadId } = await params;
    const body = await request.json().catch(() => ({}));
    const { salespersonId, notes } = body;

    const result = await salespersonService.assignLeadSalesperson({
      leadId,
      organizationId: session.organizationId,
      salespersonId: salespersonId || null,
      notes: notes || null,
      actorUserId: session.userId,
      actorName: session.fullName || session.email,
    });

    return NextResponse.json({
      success: true,
      lead: result.lead,
      assignment: result.assignment,
      message: salespersonId ? 'Salesperson assigned successfully.' : 'Lead unassigned successfully.',
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: `/api/leads/${(await params).id}/assign`,
        method: 'POST',
        category: 'DATABASE',
        errorCode: 'ASSIGN_SALESPERSON_ERROR',
        message: error.message || 'Failed to assign salesperson',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to assign salesperson', correlationId },
      { status: statusCode }
    );
  }
}
