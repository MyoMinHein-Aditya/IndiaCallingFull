import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { callSyncService } from '@/lib/services/callSyncService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
import { db } from '@/lib/db/db';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CALL_DISPATCH, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const callId = body.callId || body.id;
    const executionId = body.executionId || body.bolnaExecutionId;

    if (callId || executionId) {
      let callLookup;
      if (callId) {
        callLookup = await db.query(
          `SELECT id, bolna_execution_id, organization_id FROM public.call_records WHERE id = $1 AND organization_id = $2`,
          [callId, session.organizationId]
        );
      } else {
        callLookup = await db.query(
          `SELECT id, bolna_execution_id, organization_id FROM public.call_records WHERE bolna_execution_id = $1 AND organization_id = $2`,
          [executionId, session.organizationId]
        );
      }

      if (callLookup.rowCount === 0) {
        return NextResponse.json({ error: 'Call record not found' }, { status: 404 });
      }

      const call = callLookup.rows[0];
      const syncResult = await callSyncService.syncCallExecution(
        call.id,
        call.bolna_execution_id,
        { organizationId: session.organizationId }
      );

      return NextResponse.json({
        success: true,
        message: 'Call execution synchronized successfully',
        callId: call.id,
        executionId: call.bolna_execution_id,
        syncResult,
      });
    }

    const result = await callSyncService.reconcilePendingCalls(session.organizationId);

    return NextResponse.json({
      success: true,
      message: `Reconciliation completed: ${result.reconciled} calls updated out of ${result.scanned} scanned.`,
      ...result,
    });
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to reconcile calls' },
      { status }
    );
  }
}
