import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '@/lib/db/db';
import { signSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { auditService } from '@/lib/services/auditService';
import { emailSchema, passwordSchema, requestValidator } from '@/lib/http/validation';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string({ required_error: 'Full name is required' }).trim().min(2, 'Full name is required').max(255, 'Full name is too long'),
  organizationName: z.string({ required_error: 'Organization name is required' }).trim().min(2, 'Organization name is required').max(255, 'Organization name is too long'),
  industry: z.string({ required_error: 'Industry / business category is required' }).trim().min(2, 'Industry / business category is required').max(255, 'Industry is too long'),
  phone: z.string().trim().max(32, 'Phone number is too long').optional(),
  acceptedTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the Terms of Service and TRAI calling rules to create an account.' }),
  }),
});

const TERMS_VERSION = '2026-12';

// The running process may have finished its schema check before this column existed.
const globalForTerms = globalThis as unknown as { __termsColumnReady?: Promise<unknown> };
function ensureTermsColumns() {
  if (!globalForTerms.__termsColumnReady) {
    globalForTerms.__termsColumnReady = db.query(
      `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;`
    )
      .then(() => db.query(`ALTER TABLE public.users ADD COLUMN IF NOT EXISTS terms_version VARCHAR(50);`))
      .catch((err) => {
      globalForTerms.__termsColumnReady = undefined;
      throw err;
    });
  }
  return globalForTerms.__termsColumnReady;
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await requestValidator.parseJsonBody(req, registerSchema);
    if (parsed.response) return parsed.response;

    const { email, password, fullName, organizationName, industry, phone } = parsed.data;

    // Check if user already exists
    const existingUser = await db.query(
      'SELECT id FROM public.users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    if (existingUser.rowCount && existingUser.rowCount > 0) {
      return NextResponse.json(
        { error: 'Email already registered', message: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    await ensureTermsColumns();
    const passwordHash = await bcrypt.hash(password, 10);
    const orgSlug = organizationName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') + `-${Date.now().toString(36).substring(4)}`;
    const orgId = `org_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    const result = await db.transaction(async (client) => {
      // 1. Create User
      const userRes = await client.query(
        `
        INSERT INTO public.users (email, password_hash, full_name, phone, is_active, terms_accepted_at, terms_version)
        VALUES ($1, $2, $3, $4, TRUE, NOW(), $5)
        RETURNING id, email, full_name, phone, terms_accepted_at;
        `,
        [email.toLowerCase().trim(), passwordHash, fullName, phone || null, TERMS_VERSION]
      );
      const user = userRes.rows[0];

      // 2. Create Organization (Industry is set here and becomes immutable)
      const orgRes = await client.query(
        `
        INSERT INTO public.organizations (
          id,
          name,
          legal_name,
          slug,
          industry,
          display_name,
          telephony_rate_per_min,
          balance_inr,
          reserved_balance_inr,
          is_active
        ) VALUES ($1, $2, $2, $3, $4, $2, ${CUSTOMER_RATE_PER_MIN}, 0.00, 0.00, TRUE)
        RETURNING *;
        `,
        [orgId, organizationName.trim(), orgSlug, industry.trim()]
      );
      const organization = orgRes.rows[0];

      // 3. Create Membership as ORGANIZATION_OWNER
      await client.query(
        `
        INSERT INTO public.organization_members (
          organization_id,
          user_id,
          role,
          is_active
        ) VALUES ($1, $2, 'ORGANIZATION_OWNER', TRUE);
        `,
        [orgId, user.id]
      );

      return { user, organization };
    });

    // Sign session token
    const token = signSessionToken({
      userId: result.user.id,
      organizationId: result.organization.id,
      role: 'ORGANIZATION_OWNER',
      isSuperAdmin: false,
    });

    try {
      await auditService.logAudit({
        organizationId: result.organization.id,
        userId: result.user.id,
        action: 'USER_REGISTERED',
        resourceType: 'USER',
        resourceId: result.user.id,
        details: {
          email: result.user.email,
          orgName: result.organization.name,
          industry: result.organization.industry,
        },
      });
    } catch {
      // non-fatal audit log
    }

    const response = NextResponse.json({
      success: true,
      targetUrl: '/dashboard',
      role: 'ORGANIZATION_OWNER',
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.full_name,
        isSuperAdmin: false,
      },
      organization: {
        id: result.organization.id,
        name: result.organization.name,
        slug: result.organization.slug,
        industry: result.organization.industry,
        role: 'ORGANIZATION_OWNER',
      },
    });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error: any) {
    if (error?.code === '23505') {
      return NextResponse.json(
        { error: 'Email already registered', message: 'An account with this email already exists.' },
        { status: 409 }
      );
    }
    return requestValidator.internalErrorResponse(error, { route: '/api/auth/register', method: 'POST', category: 'AUTH', errorCode: 'REGISTER_FAILED' });
  }
}
