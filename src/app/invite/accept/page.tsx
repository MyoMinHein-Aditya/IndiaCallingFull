'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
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

type Invitation = {
  organizationName: string;
  email: string;
  fullName: string;
  role: string;
};

const ROLE_LABELS: Record<string, string> = {
  ORGANIZATION_OWNER: 'Owner',
  ORGANIZATION_ADMIN: 'Admin',
  MANAGER: 'Manager',
  OPERATOR: 'Operator',
  VIEWER: 'Viewer',
};

function roleLabel(role: string) {
  if (ROLE_LABELS[role]) return ROLE_LABELS[role];
  const words = role.toLowerCase().replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function InviteAcceptContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [validating, setValidating] = useState(true);
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token) {
      setLinkError('This link is missing its invitation code. Open the link from your invite email again.');
      setValidating(false);
      return;
    }

    async function checkToken() {
      try {
        const res = await fetch(`/api/auth/invite?token=${encodeURIComponent(token as string)}`);
        const data = await readJson(res);
        if (!res.ok || !data.invitation) {
          throw new Error(data.error || 'This invitation link is invalid or has expired.');
        }
        setInvitation(data.invitation as Invitation);
      } catch (err: any) {
        setLinkError(
          err instanceof TypeError
            ? 'We could not reach the server to check your invitation. Refresh to try again.'
            : err?.message || 'This invitation link is invalid or has expired.'
        );
      } finally {
        setValidating(false);
      }
    }

    checkToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const errs: { password?: string; confirm?: string } = {};
    if (password.length < 8) errs.password = 'Use at least 8 characters.';
    if (!confirmPassword) errs.confirm = 'Re-enter your password.';
    else if (password !== confirmPassword) errs.confirm = 'Passwords do not match.';
    setFieldErrors(errs);
    if (errs.password || errs.confirm) {
      focusFirst([errs.password ? 'invite-password' : 'invite-confirm-password']);
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/auth/invite/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(data.error || 'We could not activate your account.');
      }

      setSubmitSuccess(true);
      setTimeout(() => {
        router.push(data.redirectUrl || '/dashboard');
      }, 1200);
    } catch (err: any) {
      setSubmitError(
        err instanceof TypeError
          ? 'We could not reach the server. Check your connection and try again.'
          : err?.message || 'We could not activate your account.'
      );
      setSubmitting(false);
      setTimeout(() => alertRef.current?.focus());
    }
  };

  if (validating) {
    return (
      <AuthCard title="Join your workspace">
        <AuthSpinner label="Checking your invitation" />
      </AuthCard>
    );
  }

  if (submitSuccess) {
    return (
      <AuthCard
        title="You're in"
        description="Your password is set. Taking you to your workspace now."
      >
        <AuthSpinner label="Opening your workspace" />
      </AuthCard>
    );
  }

  if (!invitation) {
    return (
      <AuthCard
        title="This invitation can't be used"
        description="Ask the person who invited you to send a new invitation, or sign in if you have already accepted it."
      >
        <div className="space-y-6">
          {linkError && <FormAlert>{linkError}</FormAlert>}
          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center rounded-[10px] bg-[#0C0D11] px-5 text-sm font-medium text-[#FFFDF8] transition-colors hover:bg-[#26231E]"
          >
            Go to sign in
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={`Join ${invitation.organizationName}`}
      description={`${invitation.fullName ? `${invitation.fullName}, set` : 'Set'} a password to activate your account.`}
    >
      <dl className="mb-6 divide-y divide-[#E6DFD1] rounded-[10px] border border-[#E6DFD1] bg-[#FAF7F0] text-[13px]">
        <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
          <dt className="text-[#6E6556]">Workspace</dt>
          <dd className="min-w-0 truncate font-medium text-[#17150F]">{invitation.organizationName}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
          <dt className="text-[#6E6556]">Email</dt>
          <dd className="min-w-0 truncate text-[#17150F]">{invitation.email}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
          <dt className="text-[#6E6556]">Role</dt>
          <dd className="font-medium text-[#17150F]">{roleLabel(invitation.role)}</dd>
        </div>
      </dl>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate aria-busy={submitting}>
        {submitError && <FormAlert ref={alertRef}>{submitError}</FormAlert>}

        {/* Hidden username field helps password managers save the right account */}
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={invitation.email}
          readOnly
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />

        <AuthField
          id="invite-password"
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
          id="invite-confirm-password"
          label="Confirm password"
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
          {submitting ? 'Activating account' : 'Activate account'}
        </Button>
      </form>
    </AuthCard>
  );
}

export default function InviteAcceptPage() {
  return (
    <AuthShell
      tagline="Your team is already set up. Set a password and you're ready to work."
      footer={<BackHomeLink />}
    >
      <Suspense
        fallback={
          <AuthCard title="Join your workspace">
            <AuthSpinner label="Checking your invitation" />
          </AuthCard>
        }
      >
        <InviteAcceptContent />
      </Suspense>
    </AuthShell>
  );
}
