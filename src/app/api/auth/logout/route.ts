import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, getAuthContext } from '@/lib/auth/session';
import { auditService } from '@/lib/services/auditService';
import { db } from '@/lib/db/db';

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthContext(req);

    if (auth) {
      if (auth.user?.isSuperAdmin || (auth.membership?.role as string) === 'SUPER_ADMIN') {
        try {
          await db.query(
            `INSERT INTO public.super_admin_audit_logs (actor_user_id, action, reason, metadata)
             VALUES ($1, 'SUPER_ADMIN_LOGOUT', 'Super Admin logged out', $2);`,
            [
              auth.user.id,
              JSON.stringify({
                email: auth.user.email,
                logoutTime: new Date().toISOString(),
              }),
            ]
          );
        } catch {
          // non-fatal
        }
      } else if (auth.organization?.id && auth.organization.id !== 'platform') {
        try {
          await auditService.logAudit({
            organizationId: auth.organization.id,
            userId: auth.user.id,
            action: 'USER_LOGGED_OUT',
            resourceType: 'SESSION',
            resourceId: auth.user.id,
            details: {
              email: auth.user.email,
              logoutTime: new Date().toISOString(),
            },
          });
        } catch {
          // non-fatal
        }
      }
    }
  } catch {
    // non-fatal
  }

  const response = NextResponse.json({
    success: true,
    message: 'Logged out successfully.',
  });

  // Strictly eliminate session cookie across root domain
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    path: '/',
    expires: new Date(0),
    maxAge: 0,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  });
  response.cookies.delete(SESSION_COOKIE_NAME);

  return response;
}
