import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { passwordResetService } from '@/lib/services/passwordResetService';
import { requestValidator } from '@/lib/http/validation';

/**
 * POST /api/organization/members/[userId]/reset-link
 * Owners/admins (org:manage_members) create a one-hour, single-use password reset link for a
 * member of their own organization. Only an owner can create one for another owner.
 * Response: { url, expiresAt }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const authResult = await requireAuth(request, PERMISSIONS.ORG_MANAGE_MEMBERS);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  const { userId } = await params;
  if (!userId || userId.length > 100) {
    return NextResponse.json({ error: 'Not found', message: 'Member not found in organization.' }, { status: 404 });
  }

  try {
    const { url, expiresAt } = await passwordResetService.createResetLink({
      organizationId: auth.organization.id,
      targetUserId: userId,
      actorUserId: auth.user.id,
      actorRole: auth.membership.role,
      origin: request.nextUrl.origin,
      ipAddress: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
      userAgent: request.headers.get('user-agent'),
    });
    return NextResponse.json({ url, expiresAt }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    if (err?.name === 'HttpError') {
      return NextResponse.json(
        { error: err.statusCode === 404 ? 'Not found' : 'Forbidden', message: err.message },
        { status: err.statusCode }
      );
    }
    return requestValidator.internalErrorResponse(
      err,
      {
        route: '/api/organization/members/[userId]/reset-link',
        method: 'POST',
        organizationId: auth.organization.id,
        userId: auth.user.id,
      },
      'Could not create a reset link. Please try again.'
    );
  }
}
