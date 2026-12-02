import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { resetService } from '@/lib/services/resetService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    // Permission check: strictly Organization Owner, Admin, or Platform Superadmin
    const authorizedRoles = ['ORGANIZATION_OWNER', 'ORGANIZATION_ADMIN', 'PLATFORM_SUPERADMIN'];
    if (!authorizedRoles.includes(session.role)) {
      return NextResponse.json(
        { error: 'Forbidden: Only organization owners and administrators can reset application data.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { confirmationPhrase } = body;

    if (!confirmationPhrase || confirmationPhrase.trim() !== 'RESET MY ORGANIZATION DATA') {
      return NextResponse.json(
        {
          error: 'Invalid confirmation phrase. You must type "RESET MY ORGANIZATION DATA" exactly to proceed.',
        },
        { status: 400 }
      );
    }

    const ipAddress =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const summary = await resetService.resetOrganizationData(
      session.organizationId,
      session.userId,
      confirmationPhrase.trim(),
      ipAddress
    );

    return NextResponse.json({
      success: true,
      message: 'Organization application operational data has been successfully reset.',
      summary,
    });
  } catch (error: any) {
    const statusCode =
      error.statusCode ||
      (error.name === 'AuthenticationError' ? 401 : error.message?.includes('Invalid confirmation') ? 400 : 500);

    const correlationId = structuredLogger.logServerError(
      {
        route: '/api/settings/reset-data',
        method: 'POST',
        category: 'DATABASE',
        errorCode: 'RESET_DATA_ERROR',
        message: error.message || 'Failed to reset organization data',
      },
      error
    );

    return NextResponse.json(
      { error: error.message || 'Failed to execute data reset', correlationId },
      { status: statusCode }
    );
  }
}
