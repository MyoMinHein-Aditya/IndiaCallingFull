import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '@/lib/db/db';
import { signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { auditService } from '@/lib/services/auditService';
import { UserRole } from '@/lib/auth/rbac';
import { requestValidator } from '@/lib/http/validation';

const loginSchema = z.object({
  email: z.string({ required_error: 'Email is required' }).trim().toLowerCase().email('Enter a valid email address').max(255),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required').max(256),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = await requestValidator.parseJsonBody(req, loginSchema);
    if (parsed.response) return parsed.response;

    const { email, password } = parsed.data;

    // Look up user with backward-compatible resilient query
    let userRes;
    try {
      userRes = await db.query(
        `
        SELECT id, email, password_hash, full_name, is_active,
               COALESCE(is_super_admin, FALSE) AS is_super_admin,
               (SELECT COUNT(*)::int FROM public.platform_admins pa WHERE pa.user_id = public.users.id) AS is_platform_admin
        FROM public.users
        WHERE email = $1
        LIMIT 1;
        `,
        [email.toLowerCase().trim()]
      );
    } catch {
      userRes = await db.query(
        `SELECT id, email, password_hash, full_name, is_active FROM public.users WHERE email = $1 LIMIT 1;`,
        [email.toLowerCase().trim()]
      );
    }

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

    let isSuperAdmin = Boolean(user.is_super_admin) || (Number(user.is_platform_admin) > 0);
    if (!('is_super_admin' in user) && !('is_platform_admin' in user)) {
      try {
        const paRes = await db.query(
          `SELECT COUNT(*)::int as count FROM public.platform_admins WHERE user_id = $1;`,
          [user.id]
        );
        isSuperAdmin = paRes.rows[0]?.count > 0;
      } catch {
        isSuperAdmin = false;
      }
    }

    // =========================================================================
    // BRANCH A: SUPER_ADMIN IDENTITY
    // =========================================================================
    if (isSuperAdmin) {
      const token = signSessionToken({
        userId: user.id,
        role: 'SUPER_ADMIN' as UserRole,
        isSuperAdmin: true,
      });

      // Immutable platform audit log
      try {
        await db.query(
          `INSERT INTO public.super_admin_audit_logs (actor_user_id, action, reason, metadata)
           VALUES ($1, 'SUPER_ADMIN_LOGIN', 'Super Admin logged into platform control center', $2);`,
          [
            user.id,
            JSON.stringify({
              ip: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip'),
              userAgent: req.headers.get('user-agent'),
            }),
          ]
        );
      } catch (e) {
        // non-fatal
      }

      const response = NextResponse.json({
        success: true,
        role: 'SUPER_ADMIN',
        targetUrl: '/super-admin',
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          isSuperAdmin: true,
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
    }

    // =========================================================================
    // BRANCH B: ORGANIZATION_ADMIN / USER IDENTITY
    // =========================================================================
    const memberRes = await db.query(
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
      isSuperAdmin: false,
    });

    await auditService.logAudit({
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
      role: membership.role,
      targetUrl: '/dashboard',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        isSuperAdmin: false,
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
    return requestValidator.internalErrorResponse(error, { route: '/api/auth/login', method: 'POST', category: 'AUTH', errorCode: 'LOGIN_FAILED' });
  }
}
