import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '@/lib/db/db';
import { signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { logAudit } from '@/lib/services/auditService';
import { UserRole } from '@/lib/auth/rbac';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;

    // Look up user
    const userRes = await query(
      `
      SELECT id, email, password_hash, full_name, is_active
      FROM public.users
      WHERE email = $1
      LIMIT 1;
      `,
      [email.toLowerCase().trim()]
    );

    if (userRes.rowCount === 0) {
      return NextResponse.json(
        { error: 'Invalid credentials', message: 'Incorrect email or password.' },
        { status: 401 }
      );
    }

    const user = userRes.rows[0];

    if (!user.is_active) {
      return NextResponse.json(
        { error: 'Account suspended', message: 'Your account has been deactivated.' },
        { status: 403 }
      );
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return NextResponse.json(
        { error: 'Invalid credentials', message: 'Incorrect email or password.' },
        { status: 401 }
      );
    }

    // Retrieve active organization membership
    const memberRes = await query(
      `
      SELECT 
        om.role,
        om.organization_id,
        o.name AS org_name,
        o.slug AS org_slug,
        o.industry AS org_industry,
        o.is_active AS org_active
      FROM public.organization_members om
      JOIN public.organizations o ON o.id = om.organization_id
      WHERE om.user_id = $1 AND om.is_active = TRUE AND o.is_active = TRUE
      ORDER BY om.created_at ASC
      LIMIT 1;
      `,
      [user.id]
    );

    if (memberRes.rowCount === 0) {
      return NextResponse.json(
        { error: 'No active organization', message: 'You do not belong to an active organization.' },
        { status: 403 }
      );
    }

    const membership = memberRes.rows[0];

    const token = signSessionToken({
      userId: user.id,
      organizationId: membership.organization_id,
      role: membership.role as UserRole,
    });

    await logAudit({
      organizationId: membership.organization_id,
      userId: user.id,
      action: 'USER_LOGIN',
      resourceType: 'SESSION',
      details: { email: user.email },
      ipAddress: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip'),
      userAgent: req.headers.get('user-agent'),
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
      },
      organization: {
        id: membership.organization_id,
        name: membership.org_name,
        slug: membership.org_slug,
        industry: membership.org_industry,
        role: membership.role,
      },
    });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Internal server error', message: error.message },
      { status: 500 }
    );
  }
}
