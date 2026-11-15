import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS, UserRole, ROLES } from '@/lib/auth/rbac';
import {
  getOrganizationMembers,
  updateMemberRole,
} from '@/lib/services/organizationService';
import { getCachedOrFetch, buildCacheKey, invalidateTenantCache } from '@/lib/redis/cache';

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.ORG_VIEW_MEMBERS);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;
  const cacheKey = buildCacheKey(auth.organization.id, 'members');

  try {
    const { data: members, source, latencyMs } = await getCachedOrFetch(
      cacheKey,
      () => getOrganizationMembers(auth.organization.id),
      { ttlSeconds: 60 }
    );

    const response = NextResponse.json({ success: true, members });
    response.headers.set('X-Cache', source === 'database' ? 'MISS' : 'HIT');
    response.headers.set('X-Response-Time', `${latencyMs}ms`);
    return response;
  } catch (error: any) {
    console.error('Fetch members error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch members', message: error.message },
      { status: 500 }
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
    const body = await req.json();
    const { memberId, newRole } = body;

    if (!memberId || !newRole || !ROLES[newRole as UserRole]) {
      return NextResponse.json(
        { error: 'Invalid input', message: 'Valid memberId and newRole are required' },
        { status: 400 }
      );
    }

    const updated = await updateMemberRole(
      auth.organization.id,
      memberId,
      newRole as UserRole,
      auth.user.id,
      auth.membership.role
    );

    // Invalidate member cache on role change
    await invalidateTenantCache(auth.organization.id, 'members');

    return NextResponse.json({
      success: true,
      message: 'Member role updated successfully',
      member: updated,
    });
  } catch (error: any) {
    console.error('Update member role error:', error);
    return NextResponse.json(
      { error: 'Failed to update member role', message: error.message },
      { status: error.message.includes('Forbidden') ? 403 : 500 }
    );
  }
}
