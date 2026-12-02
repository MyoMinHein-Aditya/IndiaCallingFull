import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
import { leadRecoveryService } from '@/lib/services/leadRecoveryService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.LEAD_VIEW, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const report = await leadRecoveryService.recoverMissingLeads(session.organizationId);

    return NextResponse.json({
      success: true,
      message: `Lead reconciliation completed: ${report.leadsCreated} leads created, ${report.leadsUpdated} leads updated, ${report.callsLinked} calls linked across ${report.uniqueCustomersIdentified} unique customers (${report.duplicatesPrevented} duplicate cards prevented).`,
      report,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const correlationId = structuredLogger.logServerError(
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

export async function GET() {
  // Mutating operation: GET is refused so a cross-site link cannot trigger writes.
  return NextResponse.json({ error: 'Method Not Allowed. Use POST.' }, { status: 405, headers: { Allow: 'POST' } });
}
