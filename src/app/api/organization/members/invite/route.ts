import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS, UserRole, rolePolicy } from '@/lib/auth/rbac';
import { db } from '@/lib/db/db';
import { auditService } from '@/lib/services/auditService';
import { cacheService } from '@/lib/redis/cache';
import { emailSchema, requestValidator } from '@/lib/http/validation';

const INVITABLE_ROLES = ['ORGANIZATION_ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'] as const;

const inviteSchema = z.object({
  email: emailSchema,
  fullName: z
    .string({ required_error: 'Full name is required' })
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(255, 'Full name is too long'),
  role: z.enum(INVITABLE_ROLES, {
    errorMap: () => ({ message: `role must be one of: ${INVITABLE_ROLES.join(', ')}` }),
  }),
});

/**
 * POST /api/organization/members/invite  (org:manage_members)
 * Invite a new teammate. Creates a pending (inactive) user + membership and a 7-day,
 * single-use invitation link that the invitee opens at /invite/accept to set a password.
 * Response: { success, inviteUrl, expiresAt, member: { userId, email, role } }
 */
export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request, PERMISSIONS.ORG_MANAGE_MEMBERS);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  const parsed = await requestValidator.parseJsonBody(request, inviteSchema);
  if (parsed.response) return parsed.response;
  const { email, fullName, role } = parsed.data;

  const actorRole = auth.membership.role as UserRole;
  if (rolePolicy.roleRank(role) > rolePolicy.roleRank(actorRole)) {
    return NextResponse.json(
      { error: 'Forbidden', message: 'You cannot invite someone with a role higher than your own.' },
      { status: 403 }
    );
  }
  if (role === 'ORGANIZATION_ADMIN' && actorRole !== 'ORGANIZATION_OWNER') {
    return NextResponse.json(
      { error: 'Forbidden', message: 'Only the organization owner can invite admins.' },
      { status: 403 }
    );
  }

  try {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    // Unusable random password until the invitee sets their own.
    const placeholderHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

    const result = await db.transaction(async (client) => {
      const existing = await client.query(`SELECT id FROM public.users WHERE email = $1 LIMIT 1;`, [email]);
      if (existing.rows.length > 0) {
        // Never attach an existing account: accepting an invite sets the account password.
        return { conflict: true as const };
      }

      const userRes = await client.query(
        `INSERT INTO public.users (email, password_hash, full_name, is_active)
         VALUES ($1, $2, $3, FALSE)
         RETURNING id;`,
        [email, placeholderHash, fullName]
      );
      const userId = userRes.rows[0].id;

      await client.query(
        `INSERT INTO public.organization_members (organization_id, user_id, role, is_active)
         VALUES ($1, $2, $3, FALSE);`,
        [auth.organization.id, userId, role]
      );

      await client.query(
        `INSERT INTO public.organization_invitations
           (organization_id, email, full_name, role, token, expires_at, created_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());`,
        [auth.organization.id, email, fullName, role, token, expiresAt.toISOString(), auth.user.id]
      );

      return { conflict: false as const, userId: String(userId) };
    });

    if (result.conflict) {
      return NextResponse.json(
        {
          error: 'Email already registered',
          message: 'An account with this email already exists. Ask the platform administrator to add them.',
        },
        { status: 409 }
      );
    }

    await cacheService.invalidateTenantCache(auth.organization.id, 'members');
    await auditService.logAudit({
      organizationId: auth.organization.id,
      userId: auth.user.id,
      action: 'MEMBER_INVITED',
      resourceType: 'ORGANIZATION_MEMBER',
      resourceId: result.userId,
      details: { email, role, expiresAt: expiresAt.toISOString() },
    });

    return NextResponse.json(
      {
        success: true,
        inviteUrl: `${request.nextUrl.origin}/invite/accept?token=${token}`,
        expiresAt: expiresAt.toISOString(),
        member: { userId: result.userId, email, role },
      },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    if (err?.code === '23505') {
      return NextResponse.json(
        { error: 'Email already registered', message: 'An account with this email already exists.' },
        { status: 409 }
      );
    }
    return requestValidator.internalErrorResponse(
      err,
      { route: '/api/organization/members/invite', method: 'POST', organizationId: auth.organization.id, userId: auth.user.id },
      'Could not create the invitation. Please try again.'
    );
  }
}
