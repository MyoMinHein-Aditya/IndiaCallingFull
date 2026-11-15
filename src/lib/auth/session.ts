import jwt from 'jsonwebtoken';
import { NextRequest, NextResponse } from 'next/server';
import { query } from '../db/db';
import { UserRole, Permission, hasPermission } from './rbac';

export const SESSION_COOKIE_NAME = 'ic_session';
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

export interface SessionTokenPayload {
  userId: string;
  organizationId: string;
  role: UserRole;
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
  };
  membership: {
    role: UserRole;
    permissions: string[];
    joinedAt?: string;
  };
}

export function signSessionToken(payload: SessionTokenPayload): string {
  return jwt.sign(payload, SESSION_SECRET, { expiresIn: '7d' });
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  try {
    return jwt.verify(token, SESSION_SECRET) as SessionTokenPayload;
  } catch (err) {
    return null;
  }
}

export async function getAuthContext(
  req: NextRequest
): Promise<AuthContext | null> {
  // Check cookie first, then Bearer token
  let token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const authHeader = req.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
  }

  if (!token) {
    return null;
  }

  const decoded = verifySessionToken(token);

  if (!decoded || !decoded.userId || !decoded.organizationId) {
    return null;
  }

  // Validate directly against persistent database to guarantee fresh tenant context
  try {
    const res = await query(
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
      return null;
    }

    const row = res.rows[0];

    if (!row.user_active || !row.org_active || !row.member_active) {
      return null;
    }

    return {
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
        legalName: row.org_legal_name || row.org_name,
        slug: row.org_slug,
        industry: row.org_industry,
        displayName: row.org_display_name,
        logoUrl: row.org_logo_url || undefined,
        telephonyRatePerMin: parseFloat(row.telephony_rate_per_min),
        balanceInr: parseFloat(row.balance_inr),
        reservedBalanceInr: parseFloat(row.reserved_balance_inr),
        businessProfile: row.business_profile || {},
        createdAt: row.org_created_at ? new Date(row.org_created_at).toISOString() : undefined,
        isActive: Boolean(row.org_active),
      },
      membership: {
        role: row.member_role as UserRole,
        permissions: Array.isArray(row.member_permissions)
          ? row.member_permissions
          : [],
        joinedAt: row.member_joined_at ? new Date(row.member_joined_at).toISOString() : undefined,
      },
    };
  } catch (dbErr) {
    console.error('getAuthContext query error:', dbErr);
    return null;
  }
}

export async function requireAuth(
  req: NextRequest,
  requiredPermission?: Permission
): Promise<
  | { auth: AuthContext; error?: never }
  | { auth?: never; error: NextResponse }
> {
  const auth = await getAuthContext(req);

  if (!auth) {
    const errorRes = NextResponse.json(
      { error: 'Unauthorized', message: 'Authentication required' },
      { status: 401 }
    );
    // Explicitly purge invalid or expired session cookie to terminate client ping-pong loops
    if (req.cookies.has(SESSION_COOKIE_NAME)) {
      errorRes.cookies.delete(SESSION_COOKIE_NAME);
    }
    return {
      error: errorRes,
    };
  }

  if (
    requiredPermission &&
    !hasPermission(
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

export async function requireSession(
  req: NextRequest,
  requiredPermission?: Permission
) {
  const result = await requireAuth(req, requiredPermission);
  if (result.error) {
    const status = result.error.status;
    const msg = status === 403 ? 'Forbidden' : 'Authentication required';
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
  };
}
