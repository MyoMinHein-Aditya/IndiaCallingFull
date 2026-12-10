import jwt from 'jsonwebtoken';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '../db/db';
import { UserRole, Permission, rolePolicy } from './rbac';
import { structuredLogger } from '../utils/structuredLogger';
import { featureFlags } from '../config/features';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export const SESSION_COOKIE_NAME = 'ic_session';
// Development-only fallback. Never used when NODE_ENV === 'production'.
const DEV_FALLBACK_SESSION_SECRET =
  'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

/**
 * Resolve the JWT signing secret lazily (so `next build` can still import this module).
 * In production we fail closed: with no SESSION_SECRET/JWT_SECRET configured, every
 * sign/verify throws instead of silently using a publicly known key.
 */
function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET || process.env.JWT_SECRET;
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'SESSION_SECRET (or JWT_SECRET) must be set in production. Refusing to sign or verify sessions with the development fallback secret.'
    );
  }
  return DEV_FALLBACK_SESSION_SECRET;
}

export interface ImpersonationContext {
  isImpersonating: boolean;
  superAdminUserId: string;
  superAdminEmail: string;
  targetOrganizationId: string;
  targetOrganizationName: string;
  targetUserId?: string;
  targetUserEmail?: string;
  targetUserFullName?: string;
  startedAt: string;
}

export interface SessionTokenPayload {
  userId: string;
  organizationId?: string;
  role: UserRole | 'SUPER_ADMIN';
  isSuperAdmin?: boolean;
  impersonation?: ImpersonationContext;
  iat?: number;
  exp?: number;
}

export interface AuthContext {
  user: {
    id: string;
    email: string;
    fullName: string;
    phone?: string;
    createdAt?: string;
    isActive?: boolean;
    isSuperAdmin?: boolean;
    impersonation?: ImpersonationContext;
  };
  organization: {
    id: string;
    name: string;
    legalName?: string;
    slug: string;
    industry: string;
    displayName?: string;
    logoUrl?: string;
    telephonyRatePerMin: number;
    balanceInr: number;
    reservedBalanceInr: number;
    businessProfile: Record<string, any>;
    createdAt?: string;
    isActive?: boolean;
    callingSuspended?: boolean;
    suspensionReason?: string;
  };
  membership: {
    role: UserRole;
    permissions: string[];
    joinedAt?: string;
    impersonation?: ImpersonationContext;
  };
}

export function signSessionToken(payload: SessionTokenPayload): string {
  return jwt.sign(payload, getSessionSecret(), { expiresIn: '7d' });
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  // Resolved outside the try so a production misconfiguration surfaces as a clear error
  // rather than being swallowed as an "invalid token".
  const secret = getSessionSecret();
  try {
    return jwt.verify(token, secret) as SessionTokenPayload;
  } catch {
    return null;
  }
}

interface CachedAuthEntry {
  auth: AuthContext;
  expiresAt: number;
}
const authContextCache = new Map<string, CachedAuthEntry>();
const AUTH_CACHE_TTL_MS = 10000; // 10 seconds ephemeral in-memory cache for burst deduplication

export function invalidateAuthCache(userIdOrOrgId?: string): void {
  if (!userIdOrOrgId) {
    authContextCache.clear();
    return;
  }
  for (const [key, entry] of authContextCache.entries()) {
    if (entry.auth.user.id === userIdOrOrgId || entry.auth.organization.id === userIdOrOrgId) {
      authContextCache.delete(key);
    }
  }
}

export type AuthLookupResult =
  | { success: true; auth: AuthContext }
  | { success: false; reason: 'NO_TOKEN' | 'INVALID_TOKEN' | 'NOT_FOUND' | 'INACTIVE' | 'DB_ERROR'; error?: string };

export async function resolveAuthContext(req: NextRequest): Promise<AuthLookupResult> {
  // Check cookie first, then Bearer token
  let token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const authHeader = req.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
  }

  if (!token) {
    return { success: false, reason: 'NO_TOKEN' };
  }

  // Check fast in-memory cache for active valid sessions
  const cached = authContextCache.get(token);
  if (cached && cached.expiresAt > Date.now()) {
    return { success: true, auth: cached.auth };
  }

  const decoded = verifySessionToken(token);

  if (!decoded || !decoded.userId) {
    return { success: false, reason: 'INVALID_TOKEN' };
  }

  // Handle Super Admin Impersonation of an Organization
  if (decoded.impersonation?.isImpersonating && decoded.organizationId) {
    try {
      // 1. Verify super admin caller is an active platform super admin
      let superRes;
      try {
        superRes = await db.query(
          `SELECT id, email, full_name, phone, is_active, 
                  COALESCE(is_super_admin, FALSE) as is_super_admin,
                  (SELECT COUNT(*)::int FROM public.platform_admins pa WHERE pa.user_id = public.users.id) AS is_platform_admin,
                  created_at
           FROM public.users WHERE id = $1 LIMIT 1;`,
          [decoded.impersonation.superAdminUserId || decoded.userId]
        );
      } catch {
        superRes = await db.query(
          `SELECT id, email, full_name, phone, is_active, created_at FROM public.users WHERE id = $1 LIMIT 1;`,
          [decoded.impersonation.superAdminUserId || decoded.userId]
        );
      }

      if (superRes.rowCount === 0) {
        return { success: false, reason: 'NOT_FOUND' };
      }

      const superRow = superRes.rows[0];
      const isSuper = Boolean(superRow.is_super_admin) || (Number(superRow.is_platform_admin) > 0);
      if (!superRow.is_active || (!isSuper && ('is_super_admin' in superRow || 'is_platform_admin' in superRow))) {
        return { success: false, reason: 'INACTIVE' };
      }

      // 2. Fetch target organization
      const orgRes = await db.query(
        `SELECT id, name, legal_name, slug, industry, display_name, logo_url,
                telephony_rate_per_min, balance_inr, reserved_balance_inr, business_profile,
                is_active, calling_suspended, suspension_reason, created_at
         FROM public.organizations WHERE id = $1 LIMIT 1;`,
        [decoded.organizationId]
      );

      if (orgRes.rowCount === 0) {
        return { success: false, reason: 'NOT_FOUND' };
      }

      const orgRow = orgRes.rows[0];

      // 3. Resolve organization user identity
      let activeUser = superRow;
      const targetUserId = decoded.impersonation?.targetUserId || (decoded.userId !== superRow.id ? decoded.userId : null);
      if (targetUserId) {
        const uRes = await db.query(
          `SELECT id, email, full_name, phone, created_at, is_active FROM public.users WHERE id = $1 LIMIT 1;`,
          [targetUserId]
        );
        if (uRes.rows && uRes.rows.length > 0) {
          activeUser = uRes.rows[0];
        }
      } else {
        const uRes = await db.query(
          `SELECT u.id, u.email, u.full_name, u.phone, u.created_at, u.is_active, om.role
           FROM public.organization_members om
           JOIN public.users u ON om.user_id = u.id
           WHERE om.organization_id = $1 AND om.is_active = TRUE
           ORDER BY CASE WHEN om.role = 'ORGANIZATION_OWNER' THEN 1 WHEN om.role = 'ORGANIZATION_ADMIN' THEN 2 ELSE 3 END ASC
           LIMIT 1;`,
          [decoded.organizationId]
        );
        if (uRes.rows && uRes.rows.length > 0) {
          activeUser = uRes.rows[0];
        }
      }

      return {
        success: true,
        auth: {
          user: {
            id: activeUser.id,
            email: activeUser.email,
            fullName: activeUser.full_name,
            phone: activeUser.phone,
            createdAt: activeUser.created_at ? new Date(activeUser.created_at).toISOString() : undefined,
            isActive: true,
            isSuperAdmin: false,
            impersonation: decoded.impersonation,
          },
          organization: {
            id: orgRow.id,
            name: orgRow.name,
            legalName: orgRow.legal_name || orgRow.name,
            slug: orgRow.slug,
            industry: orgRow.industry,
            displayName: orgRow.display_name,
            logoUrl: orgRow.logo_url || undefined,
            telephonyRatePerMin: parseFloat(orgRow.telephony_rate_per_min || String(CUSTOMER_RATE_PER_MIN)),
            balanceInr: parseFloat(orgRow.balance_inr || '0'),
            reservedBalanceInr: parseFloat(orgRow.reserved_balance_inr || '0'),
            businessProfile: orgRow.business_profile || {},
            createdAt: orgRow.created_at ? new Date(orgRow.created_at).toISOString() : undefined,
            isActive: Boolean(orgRow.is_active),
            callingSuspended: Boolean(orgRow.calling_suspended),
            suspensionReason: orgRow.suspension_reason || undefined,
          },
          membership: {
            role: 'ORGANIZATION_OWNER' as UserRole,
            permissions: ['*'],
            impersonation: decoded.impersonation,
          },
        },
      };
    } catch (err: any) {
      return { success: false, reason: 'DB_ERROR', error: err.message };
    }
  }

  // Handle platform Super Admin identity (platform-level owner, not bound to a single tenant organization)
  if ((decoded.role as string) === 'SUPER_ADMIN' || decoded.isSuperAdmin) {
    try {
      let res;
      try {
        res = await db.query(
          `SELECT id, email, full_name, phone, is_active, 
                  COALESCE(is_super_admin, FALSE) as is_super_admin,
                  (SELECT COUNT(*)::int FROM public.platform_admins pa WHERE pa.user_id = public.users.id) AS is_platform_admin,
                  created_at
           FROM public.users WHERE id = $1 LIMIT 1;`,
          [decoded.userId]
        );
      } catch {
        res = await db.query(
          `SELECT id, email, full_name, phone, is_active, created_at FROM public.users WHERE id = $1 LIMIT 1;`,
          [decoded.userId]
        );
      }

      if (res.rowCount === 0) {
        return { success: false, reason: 'NOT_FOUND' };
      }

      const row = res.rows[0];
      const isSuper = Boolean(row.is_super_admin) || (Number(row.is_platform_admin) > 0);
      if (!row.is_active || (!isSuper && ('is_super_admin' in row || 'is_platform_admin' in row))) {
        return { success: false, reason: 'INACTIVE' };
      }

      return {
        success: true,
        auth: {
          user: {
            id: row.id,
            email: row.email,
            fullName: row.full_name,
            phone: row.phone,
            createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
            isActive: Boolean(row.is_active),
            isSuperAdmin: true,
          },
          organization: {
            id: 'platform',
            name: 'India Calling Platform',
            legalName: 'India Calling AI Technologies Pvt Ltd',
            slug: 'platform',
            industry: 'Platform Administration',
            displayName: 'Platform Control',
            telephonyRatePerMin: 0,
            balanceInr: 0,
            reservedBalanceInr: 0,
            businessProfile: {},
            isActive: true,
          },
          membership: {
            role: 'SUPER_ADMIN' as any,
            permissions: ['*'],
          },
        },
      };
    } catch (err: any) {
      return { success: false, reason: 'DB_ERROR', error: err.message };
    }
  }

  if (!decoded.organizationId) {
    return { success: false, reason: 'INVALID_TOKEN' };
  }

  // Validate directly against persistent database to guarantee fresh tenant context
  try {
    const res = await db.query(
      `
      SELECT 
        u.id AS user_id,
        u.email,
        u.full_name,
        u.phone,
        u.is_active AS user_active,
        COALESCE(u.is_super_admin, FALSE) AS is_super_admin,
        u.created_at AS user_created_at,
        o.id AS org_id,
        o.name AS org_name,
        o.legal_name AS org_legal_name,
        o.slug AS org_slug,
        o.industry AS org_industry,
        o.display_name AS org_display_name,
        o.logo_url AS org_logo_url,
        o.telephony_rate_per_min,
        o.balance_inr,
        o.reserved_balance_inr,
        o.business_profile,
        o.is_active AS org_active,
        COALESCE(o.calling_suspended, FALSE) AS org_calling_suspended,
        o.suspension_reason AS org_suspension_reason,
        o.created_at AS org_created_at,
        om.role AS member_role,
        om.permissions AS member_permissions,
        om.is_active AS member_active,
        om.created_at AS member_joined_at
      FROM public.users u
      JOIN public.organization_members om ON om.user_id = u.id AND om.organization_id = $2
      JOIN public.organizations o ON o.id = om.organization_id
      WHERE u.id = $1
      LIMIT 1;
      `,
      [decoded.userId, decoded.organizationId]
    );

    if (res.rowCount === 0) {
      return { success: false, reason: 'NOT_FOUND' };
    }

    const row = res.rows[0];

    if (!row.user_active || !row.org_active || !row.member_active) {
      return { success: false, reason: 'INACTIVE' };
    }

    const authContext: AuthContext = {
      user: {
        id: row.user_id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone,
        createdAt: row.user_created_at ? new Date(row.user_created_at).toISOString() : undefined,
        isActive: Boolean(row.user_active),
        isSuperAdmin: false,
      },
      organization: {
        id: row.org_id,
        name: row.org_name,
        legalName: row.org_legal_name || row.org_name,
        slug: row.org_slug,
        industry: row.org_industry,
        displayName: row.org_display_name,
        logoUrl: row.org_logo_url || undefined,
        telephonyRatePerMin: parseFloat(row.telephony_rate_per_min || String(CUSTOMER_RATE_PER_MIN)),
        balanceInr: parseFloat(row.balance_inr || '0'),
        reservedBalanceInr: parseFloat(row.reserved_balance_inr || '0'),
        businessProfile: row.business_profile || {},
        createdAt: row.org_created_at ? new Date(row.org_created_at).toISOString() : undefined,
        isActive: Boolean(row.org_active),
        callingSuspended: Boolean(row.org_calling_suspended),
        suspensionReason: row.org_suspension_reason || undefined,
      },
      membership: {
        role: row.member_role as UserRole,
        permissions: Array.isArray(row.member_permissions)
          ? row.member_permissions
          : [],
        joinedAt: row.member_joined_at ? new Date(row.member_joined_at).toISOString() : undefined,
      },
    };

    if (authContextCache.size > 500) {
      authContextCache.clear();
    }
    authContextCache.set(token, { auth: authContext, expiresAt: Date.now() + AUTH_CACHE_TTL_MS });

    return {
      success: true,
      auth: authContext,
    };
  } catch (dbErr: any) {
    // If the extended query failed (e.g. missing optional column on cloud PostgreSQL), attempt core guaranteed fallback
    console.warn('[auth] Extended context query failed, attempting core fallback:', dbErr?.message || dbErr);
    try {
      const fallbackRes = await db.query(
        `
        SELECT 
          u.id AS user_id,
          u.email,
          u.full_name,
          u.phone,
          u.is_active AS user_active,
          u.created_at AS user_created_at,
          o.id AS org_id,
          o.name AS org_name,
          o.slug AS org_slug,
          o.industry AS org_industry,
          o.is_active AS org_active,
          o.created_at AS org_created_at,
          om.role AS member_role,
          om.is_active AS member_active,
          om.created_at AS member_joined_at
        FROM public.users u
        JOIN public.organization_members om ON om.user_id = u.id AND om.organization_id = $2
        JOIN public.organizations o ON o.id = om.organization_id
        WHERE u.id = $1
        LIMIT 1;
        `,
        [decoded.userId, decoded.organizationId]
      );

      if (fallbackRes.rowCount === 0) {
        return { success: false, reason: 'NOT_FOUND' };
      }

      const row = fallbackRes.rows[0];

      if (!row.user_active || !row.org_active || !row.member_active) {
        return { success: false, reason: 'INACTIVE' };
      }

      return {
        success: true,
        auth: {
          user: {
            id: row.user_id,
            email: row.email,
            fullName: row.full_name,
            phone: row.phone,
            createdAt: row.user_created_at ? new Date(row.user_created_at).toISOString() : undefined,
            isActive: Boolean(row.user_active),
          },
          organization: {
            id: row.org_id,
            name: row.org_name,
            legalName: row.org_name,
            slug: row.org_slug,
            industry: row.org_industry || 'Commercial Services',
            displayName: row.org_name,
            logoUrl: undefined,
            telephonyRatePerMin: CUSTOMER_RATE_PER_MIN,
            balanceInr: 0,
            reservedBalanceInr: 0,
            businessProfile: {},
            createdAt: row.org_created_at ? new Date(row.org_created_at).toISOString() : undefined,
            isActive: Boolean(row.org_active),
          },
          membership: {
            role: row.member_role as UserRole,
            permissions: [],
            joinedAt: row.member_joined_at ? new Date(row.member_joined_at).toISOString() : undefined,
          },
        },
      };
    } catch (fallbackErr: any) {
      structuredLogger.logServerError(
        {
          route: req.nextUrl?.pathname || '/api',
          method: req.method,
          category: 'DATABASE',
          errorCode: 'AUTH_DB_UNAVAILABLE',
          message: fallbackErr?.message || 'Database connection error during auth verification',
          details: { userId: decoded.userId, orgId: decoded.organizationId },
        },
        fallbackErr
      );
      return { success: false, reason: 'DB_ERROR', error: fallbackErr?.message || 'Database connection error' };
    }
  }
}

export async function getAuthContext(req: NextRequest): Promise<AuthContext | null> {
  const result = await resolveAuthContext(req);
  return result.success ? result.auth : null;
}

export async function requireAuth(
  req: NextRequest,
  requiredPermission?: Permission
): Promise<
  | { auth: AuthContext; error?: never }
  | { auth?: never; error: NextResponse }
> {
  const result = await resolveAuthContext(req);

  if (!result.success) {
    if (result.reason === 'DB_ERROR') {
      // Do NOT purge the user session cookie on transient database errors or serverless pool reconnection
      return {
        error: NextResponse.json(
          { error: 'Database Unavailable', message: 'Unable to reach PostgreSQL database. Please retry in a few moments.' },
          { status: 503 }
        ),
      };
    }

    const errorRes = NextResponse.json(
      {
        error: result.reason === 'INACTIVE' ? 'Account Inactive' : 'Unauthorized',
        message: result.reason === 'INACTIVE' ? 'User or organization account is deactivated' : 'Authentication required',
      },
      { status: result.reason === 'INACTIVE' ? 403 : 401 }
    );

    // Purge session cookie if token is invalid, inactive, or user/org not found in persistent database
    if (
      req.cookies.has(SESSION_COOKIE_NAME) &&
      (result.reason === 'INVALID_TOKEN' || result.reason === 'INACTIVE' || result.reason === 'NOT_FOUND')
    ) {
      errorRes.cookies.set({
        name: SESSION_COOKIE_NAME,
        value: '',
        path: '/',
        expires: new Date(0),
        maxAge: 0,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
      });
      errorRes.cookies.delete(SESSION_COOKIE_NAME);
    }

    return { error: errorRes };
  }

  const { auth } = result;

  // Enforce server-side maintenance mode for non-super-admins on operational endpoints
  // (Keep authentication/session mechanisms and status checks functional per requirements)
  const pathname = req.nextUrl?.pathname || '';
  const isAuthOrStatusEndpoint = pathname === '/api/auth/me' || pathname.startsWith('/api/maintenance');

  if (!isAuthOrStatusEndpoint && !auth.user.isSuperAdmin && !auth.user.impersonation?.isImpersonating) {
    try {
      const { maintenanceService } = await import('@/lib/services/maintenanceService');
      const maint = await maintenanceService.getStatus();
      if (maint.enabled) {
        return {
          error: NextResponse.json(
            {
              error: 'Service Unavailable',
              code: 'MAINTENANCE_MODE',
              message: maint.message,
              estimatedEndTime: maint.estimatedEndTime,
            },
            { status: 503 }
          ),
        };
      }
    } catch {
      // If maintenance check fails, allow normal request processing
    }
  }

  if (
    requiredPermission &&
    !rolePolicy.hasPermission(
      auth.membership.role,
      requiredPermission,
      auth.membership.permissions
    )
  ) {
    return {
      error: NextResponse.json(
        {
          error: 'Forbidden',
          message: `Missing required permission: ${requiredPermission}`,
        },
        { status: 403 }
      ),
    };
  }

  return { auth };
}

export class AuthenticationError extends Error {
  statusCode: number;
  constructor(message = 'Authentication required', statusCode = 401) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AuthenticationError';
  }
}

export function getAuthErrorStatus(err: any): number | null {
  if (err?.statusCode && [400, 401, 403, 404, 503].includes(err.statusCode)) {
    return err.statusCode;
  }
  if (err?.name === 'AuthenticationError') {
    return err.statusCode || 401;
  }
  const msg = (err?.message || '').toLowerCase();
  if (msg.includes('authentication required') || msg.includes('unauthorized') || msg.includes('session')) {
    return 401;
  }
  if (msg.includes('forbidden') || msg.includes('insufficient permission')) {
    return 403;
  }
  if (msg.includes('database unavailable')) {
    return 503;
  }
  return null;
}

export async function requireSession(
  req: NextRequest,
  requiredPermission?: Permission
) {
  const result = await requireAuth(req, requiredPermission);
  if (result.error) {
    const status = result.error.status;
    let msg = 'Authentication required';
    if (status === 403) msg = 'Forbidden';
    else if (status === 503) msg = 'Service Unavailable';
    throw new AuthenticationError(msg, status);
  }
  const { auth } = result;

  return {
    userId: auth.user.id,
    organizationId: auth.organization.id,
    email: auth.user.email,
    fullName: auth.user.fullName,
    role: auth.membership.role,
    permissions: auth.membership.permissions,
    organization: auth.organization,
    user: auth.user,
    membership: auth.membership,
    impersonation: auth.user.impersonation,
  };
}

/**
 * Super Admin server-side session guard.
 * Validates that:
 * 1. Super Admin feature flag is enabled on the server.
 * 2. Active session token is present.
 * 3. User is explicitly marked as is_super_admin or holds the SUPER_ADMIN role.
 */
export async function requireSuperAdminSession(req: NextRequest) {
  if (!featureFlags.isSuperAdminEnabled()) {
    throw new AuthenticationError('Super Admin feature is disabled on this environment', 403);
  }

  const result = await resolveAuthContext(req);
  if (!result.success) {
    const status = result.reason === 'NO_TOKEN' ? 401 : result.reason === 'DB_ERROR' ? 503 : 401;
    throw new AuthenticationError(result.error || 'Authentication required', status);
  }

  const { auth } = result;
  const isSuper = Boolean(auth.user.isSuperAdmin) || (auth.membership.role as string) === 'SUPER_ADMIN';

  if (!isSuper) {
    throw new AuthenticationError('Forbidden: Super Admin privileges required', 403);
  }

  return {
    userId: auth.user.id,
    email: auth.user.email,
    fullName: auth.user.fullName,
    isSuperAdmin: true,
    role: auth.membership.role,
    organizationId: auth.organization.id,
    auth,
  };
}


