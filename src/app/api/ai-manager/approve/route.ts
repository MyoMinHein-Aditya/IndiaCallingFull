import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { aiManagerService } from '@/lib/services/aiManagerService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function POST(req: NextRequest) {
  // Campaign dispatch or activation requires campaign dispatch permission
  const authResult = await requireAuth(req, PERMISSIONS.CAMPAIGN_DISPATCH);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const body = await req.json();
    const { pendingActionId, decision } = body;

    if (!pendingActionId || !['APPROVE', 'REJECT'].includes(decision)) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'Valid pendingActionId and decision (APPROVE or REJECT) are required.' },
        { status: 400 }
      );
    }

    const result = await aiManagerService.handleApproval({
      pendingActionId,
      organizationId: auth.organization.id,
      userId: auth.user.id,
      decision,
    });

    return NextResponse.json({
      success: result.success,
      status: result.status,
      data: result.result,
      error: result.error,
    });
  } catch (err: any) {
    const correlationId = structuredLogger.logServerError(
      {
        route: '/api/ai-manager/approve',
        method: req.method,
        category: 'AI_MANAGER',
        errorCode: 'AI_APPROVAL_ERROR',
        message: err.message || 'AI Manager approval execution failed',
        organizationId: auth.organization.id,
        userId: auth.user.id,
      },
      err
    );

    return NextResponse.json(
      {
        error: 'Approval Execution Failed',
        message: err.message,
        correlationId,
      },
      { status: 500 }
    );
  }
}
