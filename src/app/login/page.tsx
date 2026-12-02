'use client';

import React, { Suspense, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { Button, Input, useToast } from '@/components/ui';
import { AuthShell, AuthCard, BackHomeLink } from '@/components/auth/AuthShell';
import {
  AuthField,
  AuthSpinner,
  FormAlert,
  PasswordInput,
  EMAIL_PATTERN,
  focusFirst,
  readJson,
} from '@/components/auth/AuthFields';

const SHOW_DEV_ACCOUNTS = process.env.NODE_ENV !== 'production';

// Seed accounts from src/lib/db/db.ts. Only rendered outside production.
const DEV_ACCOUNTS = [
  { label: 'RSRE Real Estate', email: 'admin_verify@indiacalling.ai', password: 'Demo@123' },
  { label: 'EduTech Global', email: 'admin@edutech.io', password: 'Demo@123' },
];

/**
 * Only accept same-origin paths inside the area the signed-in role can open,
 * so a crafted ?redirect= can't send people off-site.
 */
function safeRedirect(redirect: string | null, isSuperAdmin: boolean): string | null {
  if (!redirect) return null;
  if (!redirect.startsWith('/') || redirect.startsWith('//') || redirect.includes('\\')) return null;
  const area = isSuperAdmin ? '/super-admin' : '/dashboard';
  if (redirect === area || redirect.startsWith(`${area}/`) || redirect.startsWith(`${area}?`)) {
    return redirect;
  }
  return null;
}

type FieldErrors = { email?: string; password?: string };

function LoginForm() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const validate = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (!email.trim()) errs.email = 'Enter your work email.';
    else if (!EMAIL_PATTERN.test(email.trim())) errs.email = 'Enter an email like name@company.com.';
    if (!password) errs.password = 'Enter your password.';
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const errs = validate();
    setFieldErrors(errs);
    if (errs.email || errs.password) {
      focusFirst([errs.email ? 'login-email' : '', errs.password ? 'login-password' : ''].filter(Boolean));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await readJson(res);

      if (!res.ok) {
        throw new Error(data.message || data.error || 'Sign-in failed. Please try again.');
      }

      const isSuperAdmin = data.role === 'SUPER_ADMIN';
      toast.success(`Welcome back, ${data.user?.fullName ?? ''}`.trim());
      const dest =
        safeRedirect(redirectParam, isSuperAdmin) ||
        data.targetUrl ||
        (isSuperAdmin ? '/super-admin' : '/dashboard');
      setTimeout(() => {
        window.location.href = dest;
      }, 300);
    } catch (err: any) {
      const message =
        err instanceof TypeError
          ? 'We could not reach the server. Check your connection and try again.'
          : err?.message || 'Sign-in failed. Please try again.';
      setServerError(message);
      setLoading(false);
      setTimeout(() => alertRef.current?.focus());
    }
  };

  return (
    <AuthCard
      title="Sign in to your workspace"
      description="Use the email and password you registered with or set from your invite."
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate aria-busy={loading}>
        {serverError && <FormAlert ref={alertRef}>{serverError}</FormAlert>}

        <AuthField id="login-email" label="Work email" required error={fieldErrors.email}>
          {(a11y) => (
            <Input
              {...a11y}
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              inputClassName="h-10"
              disabled={loading}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
              }}
              placeholder="name@company.com"
            />
          )}
        </AuthField>

        <div>
          <AuthField id="login-password" label="Password" required error={fieldErrors.password}>
            {(a11y) => (
              <PasswordInput
                {...a11y}
                name="password"
                autoComplete="current-password"
                enterKeyHint="done"
                disabled={loading}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
                }}
              />
            )}
          </AuthField>
          <div className="mt-2 flex justify-end">
            <Link
              href="/forgot-password"
              className="rounded text-xs font-medium text-[#E65C00] transition-colors hover:text-[#C24D00] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          {loading ? 'Signing in' : 'Sign in'}
        </Button>
      </form>

      {SHOW_DEV_ACCOUNTS && (
        <details className="group mt-6 rounded-[10px] border border-dashed border-[#D6CCB9] bg-[#FAF7F0]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-[10px] px-3.5 py-2.5 text-xs font-medium text-[#6E6556] hover:text-[#17150F] [&::-webkit-details-marker]:hidden">
            <span>Development accounts</span>
            <ChevronDown
              className="h-3.5 w-3.5 transition-transform duration-200 ease-calm group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="space-y-2 px-3.5 pb-3.5">
            <p className="text-[11px] text-[#A3998A]">
              Seed data for local testing. Hidden in production builds.
            </p>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEV_ACCOUNTS.map((acct) => (
                <li key={acct.email}>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail(acct.email);
                      setPassword(acct.password);
                      setFieldErrors({});
                      setServerError(null);
                    }}
                    className="w-full rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] px-3 py-2 text-left transition-colors hover:border-[#D6CCB9] disabled:opacity-60"
                  >
                    <span className="block truncate text-xs font-medium text-[#17150F]">
                      {acct.label}
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-[11px] text-[#6E6556]">
                      {acct.email}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}

      <p className="mt-7 border-t border-[#E6DFD1] pt-6 text-center text-sm text-[#6E6556]">
        New to IndiaCalling?{' '}
        <Link
          href="/register"
          className="rounded font-medium text-[#E65C00] transition-colors hover:text-[#C24D00] hover:underline"
        >
          Create a workspace
        </Link>
      </p>
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <AuthShell footer={<BackHomeLink />}>
      <Suspense
        fallback={
          <AuthCard title="Sign in to your workspace">
            <AuthSpinner label="Loading sign-in" />
          </AuthCard>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
