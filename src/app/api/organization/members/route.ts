import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, invalidateAuthCache } from '@/lib/auth/session';
import { PERMISSIONS, UserRole, ROLES } from '@/lib/auth/rbac';
import { organizationService } from '@/lib/services/organizationService';
import { cacheService } from '@/lib/redis/cache';
import { z } from 'zod';
import { requestValidator } from '@/lib/http/validation';

const ROLE_VALUES = Object.keys(ROLES) as [UserRole, ...UserRole[]];

const roleUpdateSchema = z.object({
  memberId: z
    .string({ required_error: 'memberId is required' })
    .trim()
    .min(1, 'memberId is required')
    .max(100, 'memberId is invalid'),
  newRole: z.enum(ROLE_VALUES, {
    errorMap: () => ({ message: `newRole must be one of: ${ROLE_VALUES.join(', ')}` }),
  }),
});

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.ORG_VIEW_MEMBERS);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;
  const cacheKey = cacheService.buildCacheKey(auth.organization.id, 'members');

  try {
    const { data: members, source, latencyMs } = await cacheService.getCachedOrFetch(
      cacheKey,
      () => organizationService.getOrganizationMembers(auth.organization.id),
      { ttlSeconds: 60 }
    );

    const response = NextResponse.json({ success: true, members });
    response.headers.set('X-Cache', source === 'database' ? 'MISS' : 'HIT');
    response.headers.set('X-Response-Time', `${latencyMs}ms`);
    return response;
  } catch (error: any) {
    return requestValidator.internalErrorResponse(
      error,
      { route: '/api/organization/members', method: 'GET', organizationId: auth.organization.id },
      'Failed to fetch members.'
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.ORG_MANAGE_ROLES);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;

  try {
    const parsed = await requestValidator.parseJsonBody(req, roleUpdateSchema);
    if (parsed.response) return parsed.response;
    const { memberId, newRole } = parsed.data;

    // Hierarchy rules (no self-change, no escalation above own role, last owner protected)
    // are enforced inside updateMemberRole.
    const updated = await organizationService.updateMemberRole(
      auth.organization.id,
      memberId,
      newRole,
      auth.user.id,
      auth.membership.role
    );

    // Invalidate member cache and the target's cached auth context on role change
    await cacheService.invalidateTenantCache(auth.organization.id, 'members');
    if (updated?.user_id) invalidateAuthCache(updated.user_id);

    return NextResponse.json({
      success: true,
      message: 'Member role updated successfully',
      member: updated,
    });
  } catch (error: any) {
    if (error?.name === 'HttpError') {
      return NextResponse.json(
        {
          error: error.statusCode === 403 ? 'Forbidden' : 'Failed to update member role',
          message: error.message,
        },
        { status: error.statusCode }
      );
    }
    return requestValidator.internalErrorResponse(
      error,
      { route: '/api/organization/members', method: 'PATCH', organizationId: auth.organization.id, userId: auth.user.id },
      'Failed to update member role.'
    );
  }
}
