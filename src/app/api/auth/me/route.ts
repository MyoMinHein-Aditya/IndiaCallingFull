import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;

  return NextResponse.json({
    success: true,
    user: auth.user,
    organization: auth.organization,
    membership: auth.membership,
  });
}
