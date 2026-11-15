import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { callSyncService } from '@/lib/services/callSyncService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: callId } = await params;

    // 1. Fetch Call Record with Tenant Boundary Isolation
    const callRes = await db.query(
      `SELECT * FROM public.call_records WHERE id = $1 AND organization_id = $2`,
      [callId, session.organizationId]
    );

    if (callRes.rowCount === 0) {
      return NextResponse.json(
        { error: 'Call record not found or unauthorized' },
        { status: 404 }
      );
    }

    const call = callRes.rows[0];

    if (!call.bolna_execution_id) {
      return NextResponse.json(
        { error: 'Call record has no associated Bolna execution ID to synchronize' },
        { status: 400 }
      );
    }

    // 2. Execute On-Demand Synchronization
    const result = await callSyncService.syncExecution(call.bolna_execution_id, undefined, {
      requestedByUserId: session.userId,
      organizationId: session.organizationId,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to synchronize execution from Bolna' },
        { status: 502 }
      );
    }

    // 3. Fetch updated call details
    const updatedRes = await db.query(
      `SELECT * FROM public.call_records WHERE id = $1 AND organization_id = $2`,
      [callId, session.organizationId]
    );

    return NextResponse.json({
      success: true,
      message: 'Call execution synchronized successfully',
      call: updatedRes.rows[0],
      syncResult: result,
    });
  } catch (error: any) {
    const statusCode = error.name === 'AuthenticationError' ? 401 : 500;
    return NextResponse.json(
      { error: error.message || 'Call synchronization failed' },
      { status: statusCode }
    );
  }
}
