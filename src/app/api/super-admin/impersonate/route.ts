import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function POST(request: NextRequest) {
  try {
    const superAdmin = await requireSuperAdminSession(request);
    const body = await request.json().catch(() => ({}));
    const { organizationId } = body;

    if (!organizationId) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'Target organizationId is required' },
        { status: 400 }
      );
    }

    // Verify target organization exists
    const orgRes = await db.query(
      `SELECT id, name, slug, industry, is_active FROM public.organizations WHERE id = $1 LIMIT 1`,
      [organizationId]
    );

    if (orgRes.rowCount === 0) {
      return NextResponse.json(
        { error: 'Not Found', message: 'Target organization does not exist' },
        { status: 404 }
      );
    }

    const org = orgRes.rows[0];

    // Find the primary owner or administrator user for this organization
    const memberRes = await db.query(
      `SELECT om.user_id, om.role, om.permissions, u.id, u.email, u.full_name, u.phone
       FROM public.organization_members om
       JOIN public.users u ON om.user_id = u.id
       WHERE om.organization_id = $1 AND om.is_active = TRUE
       ORDER BY CASE 
         WHEN om.role = 'ORGANIZATION_OWNER' THEN 1 
         WHEN om.role = 'ORGANIZATION_ADMIN' THEN 2 
         ELSE 3 
       END ASC
       LIMIT 1`,
      [organizationId]
    );

    const orgUser = memberRes.rows[0] || null;

    // Create impersonation session payload bound to the organization and its user identity
    const token = signSessionToken({
      userId: orgUser ? orgUser.id : superAdmin.userId,
      organizationId: org.id,
      role: (orgUser?.role || 'ORGANIZATION_OWNER') as any,
      isSuperAdmin: false,
      impersonation: {
        isImpersonating: true,
        superAdminUserId: superAdmin.userId,
        superAdminEmail: superAdmin.email,
        targetOrganizationId: org.id,
        targetOrganizationName: org.name,
        targetUserId: orgUser?.id,
        targetUserEmail: orgUser?.email,
        targetUserFullName: orgUser?.full_name,
        startedAt: new Date().toISOString(),
      },
    });

    // Record audit log entry in public.super_admin_audit_logs
    try {
      await db.query(
        `INSERT INTO public.super_admin_audit_logs (
          actor_user_id, action, target_organization_id, reason, metadata, created_at
        ) VALUES ($1, $2, $3, $4, $5, NOW())`,
        [
          superAdmin.userId,
          'SUPER_ADMIN_IMPERSONATION_STARTED',
          org.id,
          `Super Admin accessed organization portal for ${org.name}`,
          JSON.stringify({
            superAdminEmail: superAdmin.email,
            targetOrganizationName: org.name,
            actingAsUserEmail: orgUser?.email || superAdmin.email,
            actingAsUserName: orgUser?.full_name || 'Organization Owner',
            ipAddress: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || '127.0.0.1',
            userAgent: request.headers.get('user-agent') || 'Unknown',
          }),
        ]
      );
    } catch (auditErr) {
      console.warn('[Audit] Failed to log impersonation start:', auditErr);
    }

    const response = NextResponse.json({
      success: true,
      redirectUrl: '/dashboard',
      targetOrganization: {
        id: org.id,
        name: org.name,
      },
      actingAsUser: orgUser ? {
        id: orgUser.id,
        email: orgUser.email,
        fullName: orgUser.full_name,
      } : null,
      message: `Impersonation session established for ${org.name}`,
    });

    // Set HTTP-only cookie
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
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 403 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: '/api/super-admin/impersonate',
        method: 'POST',
        category: 'AUTH',
        errorCode: 'IMPERSONATE_ERROR',
        message: error.message || 'Failed to establish impersonation session',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to establish impersonation session', correlationId },
      { status: statusCode }
    );
  }
}
