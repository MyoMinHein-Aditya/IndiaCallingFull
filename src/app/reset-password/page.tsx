'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui';
import { AuthShell, AuthCard, BackHomeLink } from '@/components/auth/AuthShell';
import {
  AuthField,
  AuthSpinner,
  FormAlert,
  PasswordInput,
  PasswordStrength,
  focusFirst,
  readJson,
} from '@/components/auth/AuthFields';

const INVALID_MESSAGE = 'This reset link is invalid or has expired.';

type Phase = 'checking' | 'invalid' | 'ready' | 'done';

function formatExpiry(expiresAt?: string): string | null {
  if (!expiresAt) return null;
  const d = new Date(expiresAt);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

const primaryLinkClass =
  'inline-flex h-11 w-full items-center justify-center rounded-[10px] bg-[#0C0D11] px-5 text-sm font-medium text-[#FFFDF8] transition-colors hover:bg-[#26231E]';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [phase, setPhase] = useState<Phase>('checking');
  const [invalidReason, setInvalidReason] = useState(INVALID_MESSAGE);
  const [email, setEmail] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string | undefined>();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!token) {
      setPhase('invalid');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/auth/password-reset/verify?token=${encodeURIComponent(token)}`
        );
        const data = await readJson(res);
        if (cancelled) return;
        if (res.ok && data.valid === true) {
          setEmail(typeof data.email === 'string' ? data.email : '');
          setExpiresAt(typeof data.expiresAt === 'string' ? data.expiresAt : undefined);
          setPhase('ready');
        } else {
          setPhase('invalid');
        }
      } catch {
        if (cancelled) return;
        setInvalidReason(
          'We could not reach the server to check this link. Refresh the page to try again.'
        );
        setPhase('invalid');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (phase === 'done') titleRef.current?.focus();
  }, [phase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const errs: { password?: string; confirm?: string } = {};
    if (password.length < 8) errs.password = 'Use at least 8 characters.';
    if (!confirmPassword) errs.confirm = 'Re-enter your new password.';
    else if (password !== confirmPassword) errs.confirm = 'Passwords do not match.';
    setFieldErrors(errs);
    if (errs.password || errs.confirm) {
      focusFirst([errs.password ? 'reset-password' : 'reset-confirm-password']);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/password-reset/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await readJson(res);
      if (!res.ok) {
        // A link that was used or expired meanwhile: show the invalid state.
        const msg: string = data.message || data.error || '';
        if (
          res.status === 404 ||
          res.status === 410 ||
          (res.status === 400 && /invalid|expired|already been used/i.test(msg))
        ) {
          if (msg) setInvalidReason(msg);
          setPhase('invalid');
          return;
        }
        throw new Error(data.message || data.error || 'We could not update your password.');
      }
      setPhase('done');
    } catch (err: any) {
      setSubmitError(
        err instanceof TypeError
          ? 'We could not reach the server. Check your connection and try again.'
          : err?.message || 'We could not update your password.'
      );
      setTimeout(() => alertRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  };

  if (phase === 'checking') {
    return (
      <AuthCard title="Choose a new password">
        <AuthSpinner label="Checking your reset link" />
      </AuthCard>
    );
  }

  if (phase === 'invalid') {
    return (
      <AuthCard
        title="This link can't be used"
        description="Reset links work once and expire. Ask your workspace owner or admin for a new one."
      >
        <div className="space-y-6">
          <FormAlert>{invalidReason}</FormAlert>
          <div className="space-y-3">
            <Link href="/forgot-password" className={primaryLinkClass}>
              Request a new link
            </Link>
            <p className="text-center text-sm text-[#6E6556]">
              Remembered it?{' '}
              <Link
                href="/login"
                className="rounded font-medium text-[#E65C00] hover:text-[#C24D00] hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </AuthCard>
    );
  }

  if (phase === 'done') {
    return (
      <AuthCard titleRef={titleRef} title="Password updated">
        <div className="space-y-6">
          <FormAlert tone="success">
            Your new password is saved. Sign in with it to continue.
          </FormAlert>
          <Link href="/login" className={primaryLinkClass}>
            Sign in
          </Link>
        </div>
      </AuthCard>
    );
  }

  const expiry = formatExpiry(expiresAt);

  return (
    <AuthCard
      title="Choose a new password"
      description={
        <>
          {email ? (
            <>
              For <span className="font-medium text-[#17150F]">{email}</span>.
            </>
          ) : null}
          {expiry ? <> This link expires {expiry} IST.</> : null}
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate aria-busy={submitting}>
        {submitError && <FormAlert ref={alertRef}>{submitError}</FormAlert>}

        {/* The verify endpoint may mask the address; only hint real ones to password managers. */}
        {email && !email.includes('*') && (
          <input
            type="email"
            name="username"
            autoComplete="username"
            value={email}
            readOnly
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          />
        )}

        <AuthField
          id="reset-password"
          label="New password"
          required
          error={fieldErrors.password}
          hint="At least 8 characters."
          after={<PasswordStrength password={password} />}
        >
          {(a11y) => (
            <PasswordInput
              {...a11y}
              name="password"
              autoComplete="new-password"
              enterKeyHint="next"
              disabled={submitting}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
              }}
            />
          )}
        </AuthField>

        <AuthField
          id="reset-confirm-password"
          label="Confirm new password"
          required
          error={fieldErrors.confirm}
        >
          {(a11y) => (
            <PasswordInput
              {...a11y}
              fieldName="confirm password"
              name="confirmPassword"
              autoComplete="new-password"
              enterKeyHint="done"
              disabled={submitting}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirm) setFieldErrors((f) => ({ ...f, confirm: undefined }));
              }}
            />
          )}
        </AuthField>

        <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
          {submitting ? 'Saving password' : 'Save new password'}
        </Button>
      </form>
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      tagline="Access is managed by your workspace, so your owner or admin can always get you back in."
      footer={<BackHomeLink />}
    >
      <Suspense
        fallback={
          <AuthCard title="Choose a new password">
            <AuthSpinner label="Checking your reset link" />
          </AuthCard>
        }
      >
        <ResetPasswordContent />
      </Suspense>
    </AuthShell>
  );
}
