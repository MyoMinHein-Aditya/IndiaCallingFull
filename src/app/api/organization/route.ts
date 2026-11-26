import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, invalidateAuthCache } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { updateOrganizationProfile } from '@/lib/services/organizationService';
import { query } from '@/lib/db/db';
import { getCachedOrFetch, buildCacheKey, invalidateTenantCache } from '@/lib/redis/cache';

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;
  const cacheKey = buildCacheKey(auth.organization.id, 'profile');

  try {
    const { data: organization, source, latencyMs } = await getCachedOrFetch(
      cacheKey,
      async () => {
        const res = await query(
          `
          SELECT 
            id,
            name,
            legal_name,
            slug,
            industry,
            display_name,
            logo_url,
            description,
            contact_email,
            contact_phone,
            website,
            address,
            telephony_rate_per_min,
            balance_inr,
            reserved_balance_inr,
            is_active,
            business_profile,
            created_at,
            updated_at
          FROM public.organizations
          WHERE id = $1;
          `,
          [auth.organization.id]
        );

        if (res.rowCount === 0) {
          throw new Error('Organization not found');
        }

        return res.rows[0];
      },
      { ttlSeconds: 300, skipProhibitionCheck: true }
    );

    const response = NextResponse.json({
      success: true,
      organization,
    });

    response.headers.set('X-Cache', source === 'database' ? 'MISS' : 'HIT');
    response.headers.set('X-Response-Time', `${latencyMs}ms`);

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error fetching organization' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.ORG_MANAGE_PROFILE);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;

  try {
    const body = await req.json();

    // Check if client tried to change industry
    if (body.industry && body.industry !== auth.organization.industry) {
      return NextResponse.json(
        {
          error: 'Immutable field',
          message:
            'Organization business category/industry is immutable after creation and cannot be changed.',
        },
        { status: 400 }
      );
    }

    const updated = await updateOrganizationProfile({
      organizationId: auth.organization.id,
      actorUserId: auth.user.id,
      actorRole: auth.membership.role,
      displayName: body.displayName,
      logoUrl: body.logoUrl,
      description: body.description,
      contactEmail: body.contactEmail,
      contactPhone: body.contactPhone,
      website: body.website,
      address: body.address,
      legalName: body.legalName,
      businessProfile: body.businessProfile,
    });

    // Invalidate tenant profile and dashboard cache on update
    invalidateAuthCache(auth.organization.id);
    await invalidateTenantCache(auth.organization.id, 'profile');
    await invalidateTenantCache(auth.organization.id, 'dashboard');

    return NextResponse.json({
      success: true,
      message: 'Organization profile updated successfully',
      organization: updated,
    });
  } catch (error: any) {
    console.error('Update org profile error:', error);
    return NextResponse.json(
      { error: 'Failed to update organization profile', message: error.message },
      { status: error.message.includes('Forbidden') ? 403 : 500 }
    );
  }
}

export const PUT = PATCH;

