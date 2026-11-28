'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { UserRole } from '@/lib/auth/rbac';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  createdAt?: string;
  isActive?: boolean;
  callingSuspended?: boolean;
  suspensionReason?: string;
}

export interface AuthOrganization {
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
}

export interface AuthMembership {
  role: UserRole;
  permissions: string[];
  joinedAt?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  organization: AuthOrganization | null;
  membership: AuthMembership | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

// In-flight promise to deduplicate concurrent /api/auth/me requests across components
let inFlightAuthPromise: Promise<any> | null = null;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [organization, setOrganization] = useState<AuthOrganization | null>(null);
  const [membership, setMembership] = useState<AuthMembership | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const hasFetchedRef = useRef(false);

  const fetchSession = useCallback(async (force = false) => {
    // If we already fetched authenticated session and not forced, reuse existing state
    if (!force && hasFetchedRef.current) {
      setLoading(false);
      return;
    }

    try {
      if (!inFlightAuthPromise || force) {
        inFlightAuthPromise = fetch('/api/auth/me', {
          headers: { 'Cache-Control': 'no-cache' },
        }).then(async (res) => {
          const resText = await res.text();
          let data: any = {};
          try {
            data = resText ? JSON.parse(resText) : {};
          } catch {
            data = {};
          }
          if (!res.ok) {
            const err = new Error(data.message || data.error || 'Unauthorized');
            (err as any).status = res.status;
            throw err;
          }
          return data;
        }).finally(() => {
          inFlightAuthPromise = null;
        });
      }

      const data = await inFlightAuthPromise;
      const isImpersonating = Boolean(
        data.user?.impersonation?.isImpersonating || 
        data.membership?.impersonation?.isImpersonating
      );

      // Only redirect pure Super Admins away from /dashboard
      if (!isImpersonating && (data.user?.isSuperAdmin || data.membership?.role === 'SUPER_ADMIN')) {
        router.replace('/super-admin');
        return;
      }
      setUser(data.user);
      setOrganization(data.organization);
      setMembership(data.membership);
      setAuthError(null);
      hasFetchedRef.current = true;
    } catch (err: any) {
      setUser(null);
      setOrganization(null);
      setMembership(null);
      hasFetchedRef.current = false;
      setAuthError(err.message || 'Authentication failed');

      // If unauthorized, forbidden, or session invalid in /dashboard, purge session and navigate to /login
      if ((err.status === 401 || err.status === 403) && pathname?.startsWith('/dashboard')) {
        try {
          fetch('/api/auth/logout', { method: 'POST' });
        } catch {
          // ignore
        }
        document.cookie = 'ic_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        window.location.href = '/login?logout=1';
      }
    } finally {
      setLoading(false);
    }
  }, [pathname, router]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setOrganization(null);
      setMembership(null);
      hasFetchedRef.current = false;
      document.cookie = 'ic_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      window.location.href = '/login';
    }
  }, [router]);

  const refreshAuth = useCallback(async () => {
    setLoading(true);
    await fetchSession(true);
  }, [fetchSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        organization,
        membership,
        loading,
        error: authError,
        isAuthenticated: !!user && !!organization,
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
