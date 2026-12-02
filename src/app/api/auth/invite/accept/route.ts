import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db/db';
import { signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { UserRole } from '@/lib/auth/rbac';
import { z } from 'zod';
import { passwordSchema, requestValidator } from '@/lib/http/validation';

const acceptSchema = z
  .object({
    token: z.string({ required_error: 'Valid invitation token is required' }).trim().min(16, 'Valid invitation token is required').max(200),
    password: passwordSchema,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
  })
  .refine((v) => v.password === v.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

export async function POST(request: NextRequest) {
  try {
    const parsed = await requestValidator.parseJsonBody(request, acceptSchema);
    if (parsed.response) {
      // Keep the legacy top-level error text the accept page shows.
      const body = await parsed.response.clone().json().catch(() => ({}));
      return NextResponse.json({ ...body, error: body.message || body.error }, { status: 400 });
    }
    const { token, password } = parsed.data;

    // Lookup invitation
    const invRes = await db.query(`
      SELECT 
        inv.id, inv.organization_id, inv.email, inv.full_name, inv.role,
        inv.expires_at, inv.accepted_at,
        o.name AS organization_name
      FROM public.organization_invitations inv
      JOIN public.organizations o ON o.id = inv.organization_id
      WHERE inv.token = $1
      LIMIT 1;
    `, [token]);

    if (invRes.rowCount === 0) {
      return NextResponse.json({ error: 'Invalid invitation link' }, { status: 404 });
    }

    const inv = invRes.rows[0];

    if (inv.accepted_at) {
      return NextResponse.json(
        { error: 'This invitation has already been accepted' },
        { status: 410 }
      );
    }

    if (new Date(inv.expires_at) < new Date()) {
      return NextResponse.json(
        { error: 'This invitation link has expired' },
        { status: 410 }
      );
    }

    // Hash client's self-chosen password
    const passwordHash = await bcrypt.hash(password, 10);

    // Update user password and ensure is_active = true
    const userUpdateRes = await db.query(`
      UPDATE public.users 
      SET password_hash = $1, is_active = TRUE, updated_at = NOW()
      WHERE email = $2
      RETURNING id, email, full_name;
    `, [passwordHash, inv.email.toLowerCase().trim()]);

    if (userUpdateRes.rowCount === 0) {
      return NextResponse.json(
        { error: 'Associated user record could not be found' },
        { status: 404 }
      );
    }

    const user = userUpdateRes.rows[0];

    // Mark invitation accepted
    await db.query(`
      UPDATE public.organization_invitations 
      SET accepted_at = NOW() 
      WHERE id = $1;
    `, [inv.id]);

    // Ensure member is active
    await db.query(`
      UPDATE public.organization_members
      SET is_active = TRUE, updated_at = NOW()
      WHERE organization_id = $1 AND user_id = $2;
    `, [inv.organization_id, user.id]);

    // Sign session token for tenant portal
    const sessionToken = signSessionToken({
      userId: user.id,
      organizationId: inv.organization_id,
      role: (inv.role || 'ORGANIZATION_OWNER') as UserRole,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Password established successfully. Welcome to India Calling.',
      redirectUrl: '/dashboard',
    });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: any) {
    return requestValidator.internalErrorResponse(error, { route: '/api/auth/invite/accept', method: 'POST', category: 'AUTH', errorCode: 'INVITE_ACCEPT_FAILED' }, 'Failed to accept invitation. Please try again.');
  }
}
