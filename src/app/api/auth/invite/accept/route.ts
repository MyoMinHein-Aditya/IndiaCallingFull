import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db/db';
import { signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { UserRole } from '@/lib/auth/rbac';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { token, password, confirmPassword } = body;

    if (!token || typeof token !== 'string') {
      return NextResponse.json({ error: 'Valid invitation token is required' }, { status: 400 });
    }

    if (!password || typeof password !== 'string' || password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match' },
        { status: 400 }
      );
    }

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
    console.error('Invitation accept error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to accept invitation' },
      { status: 500 }
    );
  }
}
