import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

interface TokenPayload {
  userId?: string;
  organizationId?: string;
  role?: string;
  isSuperAdmin?: boolean;
  impersonation?: {
    isImpersonating?: boolean;
    superAdminUserId?: string;
    superAdminEmail?: string;
    targetOrganizationId?: string;
    targetOrganizationName?: string;
  };
  exp?: number;
}

function parseJwtPayload(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('ic_session')?.value;

  let isValidSession = false;
  let isSuperAdmin = false;
  let isOrgUser = false;
  let isImpersonating = false;

  if (sessionCookie) {
    const payload = parseJwtPayload(sessionCookie);
    if (payload && payload.userId && payload.exp && payload.exp * 1000 > Date.now()) {
      isValidSession = true;
      isImpersonating = payload.impersonation?.isImpersonating === true;

      if (isImpersonating) {
        // While impersonating an organization, user acts as organization user in /dashboard
        isOrgUser = true;
        // Still has super admin privilege so they can return to /super-admin
        isSuperAdmin = true;
      } else if (payload.isSuperAdmin === true || payload.role === 'SUPER_ADMIN') {
        isSuperAdmin = true;
      } else if (payload.organizationId) {
        isOrgUser = true;
      }
    }
  }

  // =========================================================================
  // 1. Guard /super-admin routes (Platform Super Admin Only)
  // =========================================================================
  if (pathname.startsWith('/super-admin')) {
    if (!isValidSession) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      const res = NextResponse.redirect(loginUrl);
      if (sessionCookie) res.cookies.delete('ic_session');
      return res;
    }

    // Organization users cannot enter Super Admin
    if (!isSuperAdmin) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    return NextResponse.next();
  }

  // =========================================================================
  // 2. Guard /dashboard routes (Organization Users + Super Admin Impersonation)
  // =========================================================================
  if (pathname.startsWith('/dashboard')) {
    if (!isValidSession) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      const res = NextResponse.redirect(loginUrl);
      if (sessionCookie) res.cookies.delete('ic_session');
      return res;
    }

    // Pure Super Admin without active impersonation cannot enter customer portal directly
    if (isSuperAdmin && !isImpersonating) {
      return NextResponse.redirect(new URL('/super-admin', request.url));
    }

    if (!isOrgUser) {
      const loginUrl = new URL('/login', request.url);
      const res = NextResponse.redirect(loginUrl);
      if (sessionCookie) res.cookies.delete('ic_session');
      return res;
    }

    return NextResponse.next();
  }

  // =========================================================================
  // 3. Guard /login and /register routes (Prevent authenticated loops)
  // =========================================================================
  if (pathname === '/login' || pathname === '/register') {
    // If user explicitly requests logout or reset, clear session cookie immediately and render login
    if (
      request.nextUrl.searchParams.has('logout') ||
      request.nextUrl.searchParams.has('clear') ||
      request.nextUrl.searchParams.has('force')
    ) {
      const res = NextResponse.next();
      res.cookies.set({
        name: 'ic_session',
        value: '',
        path: '/',
        expires: new Date(0),
        maxAge: 0,
      });
      res.cookies.delete('ic_session');
      return res;
    }

    if (isValidSession) {
      if (isImpersonating) {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      } else if (isSuperAdmin) {
        return NextResponse.redirect(new URL('/super-admin', request.url));
      } else if (isOrgUser) {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
    } else if (sessionCookie) {
      // Clear invalid/expired cookie
      const res = NextResponse.next();
      res.cookies.delete('ic_session');
      return res;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/super-admin/:path*', '/dashboard/:path*', '/login', '/register'],
};
