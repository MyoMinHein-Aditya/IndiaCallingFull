import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function parseJwtPayload(token: string): { exp?: number; userId?: string; organizationId?: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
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
  if (sessionCookie) {
    const payload = parseJwtPayload(sessionCookie);
    if (payload && payload.userId && payload.organizationId) {
      if (payload.exp && payload.exp * 1000 > Date.now()) {
        isValidSession = true;
      }
    }
  }

  // 1. Guard /dashboard routes
  if (pathname.startsWith('/dashboard')) {
    if (!isValidSession) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      const res = NextResponse.redirect(loginUrl);
      if (sessionCookie) {
        // Stale or corrupt token: eliminate cookie immediately to break redirect loops
        res.cookies.delete('ic_session');
      }
      return res;
    }
  }

  // 2. Guard /login and /register routes (prevent authenticated loop)
  if (pathname === '/login' || pathname === '/register') {
    if (isValidSession) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    } else if (sessionCookie) {
      // Invalid token present on login screen: clear it to prevent stale state
      const res = NextResponse.next();
      res.cookies.delete('ic_session');
      return res;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/login', '/register'],
};
