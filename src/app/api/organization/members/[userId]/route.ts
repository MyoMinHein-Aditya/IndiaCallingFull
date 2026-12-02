import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, invalidateAuthCache } from '@/lib/auth/session';
import { PERMISSIONS, ROLES, UserRole } from '@/lib/auth/rbac';
import { organizationService } from '@/lib/services/organizationService';
import { cacheService } from '@/lib/redis/cache';
import { requestValidator } from '@/lib/http/validation';

const ROLE_VALUES = Object.keys(ROLES) as [UserRole, ...UserRole[]];

const patchSchema = z.object({
  role: z.enum(ROLE_VALUES, {
    errorMap: () => ({ message: `role must be one of: ${ROLE_VALUES.join(', ')}` }),
  }),
});

function httpErrorResponse(err: any) {
  return NextResponse.json(
    {
      error: err.statusCode === 403 ? 'Forbidden' : err.statusCode === 404 ? 'Not found' : 'Request failed',
      message: err.message,
    },
    { status: err.statusCode }
  );
}

/**
 * PATCH /api/organization/members/[userId]  { role }   (org:manage_members)
 * Same guards as PATCH /api/organization/members: no self-change, no escalation above your
 * own role, non-owners only manage members below them, last owner cannot be demoted.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const authResult = await requireAuth(request, PERMISSIONS.ORG_MANAGE_MEMBERS);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;
  const { userId } = await params;

  const parsed = await requestValidator.parseJsonBody(request, patchSchema);
  if (parsed.response) return parsed.response;

  try {
    const memberId = await organizationService.getMembershipIdForUser(auth.organization.id, userId);
    const updated = await organizationService.updateMemberRole(
      auth.organization.id,
      memberId,
      parsed.data.role,
      auth.user.id,
      auth.membership.role
    );
    await cacheService.invalidateTenantCache(auth.organization.id, 'members');
    invalidateAuthCache(userId);
    return NextResponse.json({ success: true, message: 'Member role updated successfully', member: updated });
  } catch (err: any) {
    if (err?.name === 'HttpError') return httpErrorResponse(err);
    return requestValidator.internalErrorResponse(
      err,
      { route: '/api/organization/members/[userId]', method: 'PATCH', organizationId: auth.organization.id, userId: auth.user.id },
      'Failed to update member role.'
    );
  }
}

/**
 * DELETE /api/organization/members/[userId]   (org:manage_members)
 * Removes the member from this organization. Cannot remove yourself or the last owner.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const authResult = await requireAuth(request, PERMISSIONS.ORG_MANAGE_MEMBERS);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;
  const { userId } = await params;

  try {
    const removed = await organizationService.removeMember({
      organizationId: auth.organization.id,
      targetUserId: userId,
      actorUserId: auth.user.id,
      actorRole: auth.membership.role,
    });
    await cacheService.invalidateTenantCache(auth.organization.id, 'members');
    invalidateAuthCache(removed.userId);
    return NextResponse.json({ success: true, message: 'Member removed from the organization.' });
  } catch (err: any) {
    if (err?.name === 'HttpError') return httpErrorResponse(err);
    return requestValidator.internalErrorResponse(
      err,
      { route: '/api/organization/members/[userId]', method: 'DELETE', organizationId: auth.organization.id, userId: auth.user.id },
      'Failed to remove member.'
    );
  }
}
