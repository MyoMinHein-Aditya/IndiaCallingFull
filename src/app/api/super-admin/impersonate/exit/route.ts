import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthContext, signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function POST(request: NextRequest) {
  try {
    const authResult = await resolveAuthContext(request);
    if (!authResult.success) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { auth } = authResult;
    const impersonation = auth.user.impersonation || auth.membership.impersonation;

    if (!impersonation || !impersonation.isImpersonating) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'No active impersonation session found' },
        { status: 400 }
      );
    }

    // Re-issue pure Super Admin session token
    const token = signSessionToken({
      userId: impersonation.superAdminUserId,
      role: 'SUPER_ADMIN',
      isSuperAdmin: true,
    });

    // Record audit log entry in public.super_admin_audit_logs
    try {
      await db.query(
        `INSERT INTO public.super_admin_audit_logs (
          actor_user_id, action, target_organization_id, reason, metadata, created_at
        ) VALUES ($1, $2, $3, $4, $5, NOW())`,
        [
          impersonation.superAdminUserId,
          'SUPER_ADMIN_IMPERSONATION_ENDED',
          impersonation.targetOrganizationId,
          `Super Admin impersonation ended for ${impersonation.targetOrganizationName}`,
          JSON.stringify({
            superAdminEmail: impersonation.superAdminEmail,
            targetOrganizationName: impersonation.targetOrganizationName,
            ipAddress: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || '127.0.0.1',
            userAgent: request.headers.get('user-agent') || 'Unknown',
          }),
        ]
      );
    } catch (auditErr) {
      console.warn('[Audit] Failed to log impersonation exit:', auditErr);
    }

    const response = NextResponse.json({
      success: true,
      redirectUrl: '/super-admin/organizations',
      message: 'Impersonation session ended. Returned to Super Admin Console.',
    });

    // Set cookie with pure Super Admin session
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (error: any) {
    const statusCode = error.statusCode || 500;
    const correlationId = structuredLogger.logServerError(
      {
        route: '/api/super-admin/impersonate/exit',
        method: 'POST',
        category: 'AUTH',
        errorCode: 'IMPERSONATE_EXIT_ERROR',
        message: error.message || 'Failed to exit impersonation session',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to exit impersonation session', correlationId },
      { status: statusCode }
    );
  }
}
