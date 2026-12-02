import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, invalidateAuthCache } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { organizationService } from '@/lib/services/organizationService';
import { db } from '@/lib/db/db';
import { cacheService } from '@/lib/redis/cache';
import { z } from 'zod';
import { requestValidator } from '@/lib/http/validation';

const optionalText = (max: number, label: string) =>
  z
    .string({ invalid_type_error: `${label} must be text` })
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .optional()
    .nullable();

const orgUpdateSchema = z.object({
  displayName: z.string({ invalid_type_error: 'Display name must be text' }).trim().min(2, 'Display name must be at least 2 characters').max(255, 'Display name must be at most 255 characters').optional(),
  logoUrl: optionalText(2048, 'Logo URL'),
  description: optionalText(5000, 'Description'),
  contactEmail: z.union([z.literal(''), z.string().trim().email('Enter a valid contact email').max(255)]).optional().nullable(),
  contactPhone: optionalText(32, 'Contact phone'),
  website: optionalText(500, 'Website'),
  address: optionalText(1000, 'Address'),
  legalName: optionalText(255, 'Legal name'),
  industry: z.string().optional(),
  businessProfile: z.record(z.any(), { invalid_type_error: 'Business profile must be an object' }).optional(),
});

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;
  const cacheKey = cacheService.buildCacheKey(auth.organization.id, 'profile');

  try {
    const { data: organization, source, latencyMs } = await cacheService.getCachedOrFetch(
      cacheKey,
      async () => {
        const res = await db.query(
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
    const parsed = await requestValidator.parseJsonBody(req, orgUpdateSchema);
    if (parsed.response) return parsed.response;
    const body = parsed.data;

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

    const updated = await organizationService.updateOrganizationProfile({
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
      legalName: body.legalName ?? undefined,
      businessProfile: body.businessProfile,
    });

    // Invalidate tenant profile and dashboard cache on update
    invalidateAuthCache(auth.organization.id);
    await cacheService.invalidateTenantCache(auth.organization.id, 'profile');
    await cacheService.invalidateTenantCache(auth.organization.id, 'dashboard');

    return NextResponse.json({
      success: true,
      message: 'Organization profile updated successfully',
      organization: updated,
    });
  } catch (error: any) {
    const msg: string = error?.message || '';
    if (msg.startsWith('Forbidden')) {
      return NextResponse.json({ error: 'Forbidden', message: msg }, { status: 403 });
    }
    if (msg === 'Organization not found.') {
      return NextResponse.json({ error: 'Not found', message: msg }, { status: 404 });
    }
    return requestValidator.internalErrorResponse(error, { route: '/api/organization', method: 'PATCH', organizationId: auth.organization.id, userId: auth.user.id }, 'Failed to update organization profile.');
  }
}

export const PUT = PATCH;

