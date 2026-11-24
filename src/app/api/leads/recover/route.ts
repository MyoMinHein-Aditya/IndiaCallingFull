import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';
import { leadRecoveryService } from '@/lib/services/leadRecoveryService';
import { logServerError } from '@/lib/utils/structuredLogger';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!hasPermission(session.role, PERMISSIONS.LEAD_VIEW, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const report = await leadRecoveryService.recoverMissingLeads(session.organizationId);

    return NextResponse.json({
      success: true,
      message: `Lead reconciliation completed: ${report.leadsCreated} leads created, ${report.leadsUpdated} leads updated, ${report.callsLinked} calls linked across ${report.uniqueCustomersIdentified} unique customers (${report.duplicatesPrevented} duplicate cards prevented).`,
      report,
    });
  } catch (error: any) {
    const correlationId = logServerError(
      {
        route: '/api/leads/recover',
        method: 'POST',
        category: 'DATABASE',
        errorCode: 'LEAD_RECOVERY_ERROR',
        message: error.message || 'Lead recovery execution failed',
      },
      error
    );

    return NextResponse.json(
      { error: error.message || 'Failed to recover missing leads', correlationId },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
