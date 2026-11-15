import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, getAuthContext } from '@/lib/auth/session';
import { logAudit } from '@/lib/services/auditService';

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);

  if (auth) {
    await logAudit({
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

  return response;
}
