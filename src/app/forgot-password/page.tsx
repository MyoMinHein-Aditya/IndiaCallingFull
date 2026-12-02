'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { AuthShell, AuthCard, BackHomeLink } from '@/components/auth/AuthShell';
import {
  AuthField,
  FormAlert,
  EMAIL_PATTERN,
  focusFirst,
} from '@/components/auth/AuthFields';

const CONFIRMATION =
  'If an account exists for that email, your workspace administrators have been notified. They can send you a secure reset link.';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  // Move focus to the confirmation heading once it renders.
  useEffect(() => {
    if (sent) titleRef.current?.focus();
  }, [sent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNetworkError(null);

    const value = email.trim();
    if (!value) {
      setEmailError('Enter the email you sign in with.');
      focusFirst(['forgot-email']);
      return;
    }
    if (!EMAIL_PATTERN.test(value)) {
      setEmailError('Enter an email like name@company.com.');
      focusFirst(['forgot-email']);
      return;
    }
    setEmailError(undefined);

    setLoading(true);
    try {
      const res = await fetch('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: value }),
      });
      if (res.status === 429) {
        setNetworkError('Too many requests. Wait a few minutes and try again.');
        setLoading(false);
        setTimeout(() => alertRef.current?.focus());
        return;
      }
      // Every other response gets the same confirmation, so this page never
      // reveals whether an account exists.
      setSent(true);
    } catch {
      setNetworkError('We could not reach the server. Check your connection and try again.');
      setTimeout(() => alertRef.current?.focus());
    } finally {
      setLoading(false);
    }
  };

  const backToSignIn = (
    <Link
      href="/login"
      className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-[#E65C00] transition-colors hover:text-[#C24D00] hover:underline"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back to sign in
    </Link>
  );

  return (
    <AuthShell
      tagline="Access is managed by your workspace, so your owner or admin can always get you back in."
      footer={<BackHomeLink />}
    >
      {sent ? (
        <AuthCard titleRef={titleRef} title="Check with your admin">
          <div className="space-y-6">
            <FormAlert tone="success">{CONFIRMATION}</FormAlert>
            <p className="text-sm leading-relaxed text-[#6E6556]">
              If you don&apos;t hear back, contact your workspace owner or admin directly.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6DFD1] pt-6">
              {backToSignIn}
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setTimeout(() => focusFirst(['forgot-email']));
                }}
                className="rounded text-sm font-medium text-[#6E6556] transition-colors hover:text-[#17150F]"
              >
                Use a different email
              </button>
            </div>
          </div>
        </AuthCard>
      ) : (
        <AuthCard
          title="Reset your password"
          description="Password resets are issued by your workspace owner or an admin. Enter your email and we'll let them know you need a reset link."
        >
          <form className="space-y-5" onSubmit={handleSubmit} noValidate aria-busy={loading}>
            {networkError && <FormAlert ref={alertRef}>{networkError}</FormAlert>}

            <AuthField id="forgot-email" label="Work email" required error={emailError}>
              {(a11y) => (
                <Input
                  {...a11y}
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  enterKeyHint="send"
                  inputClassName="h-10"
                  placeholder="name@company.com"
                  disabled={loading}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(undefined);
                  }}
                />
              )}
            </AuthField>

            <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
              {loading ? 'Sending request' : 'Request a reset link'}
            </Button>
          </form>

          <div className="mt-7 border-t border-[#E6DFD1] pt-6">{backToSignIn}</div>
        </AuthCard>
      )}
    </AuthShell>
  );
}
