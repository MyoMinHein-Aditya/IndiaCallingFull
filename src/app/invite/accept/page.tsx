'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Lock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  Building2,
  Mail,
  UserCheck,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  Input,
  FormField,
  Badge,
  IndiaCallingLogo,
} from '@/components/ui';

function InviteAcceptContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [validating, setValidating] = useState(true);
  const [invitation, setInvitation] = useState<{
    organizationName: string;
    email: string;
    fullName: string;
    role: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('No invitation token provided in the URL.');
      setValidating(false);
      return;
    }

    async function checkToken() {
      try {
        const res = await fetch(`/api/auth/invite?token=${encodeURIComponent(token as string)}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Invalid or expired invitation link');
        }
        setInvitation(data.invitation);
      } catch (err: any) {
        setError(err.message || 'Failed to validate invitation');
      } finally {
        setValidating(false);
      }
    }

    checkToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const res = await fetch('/api/auth/invite/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          password,
          confirmPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to activate account');
      }

      setSubmitSuccess(true);
      setTimeout(() => {
        router.push(data.redirectUrl || '/dashboard');
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Error activating account');
      setSubmitting(false);
    }
  };

  if (validating) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#F4F4F5] px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#EA580C] border-t-transparent" />
          <p className="text-xs sm:text-sm text-[#71717A] font-medium">
            Validating Secure Workspace Invitation...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#F4F4F5] text-[#18181B] flex flex-col justify-center items-center py-10 px-4 sm:px-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/" className="mb-2 focus-visible:outline-none">
            <IndiaCallingLogo size="lg" showBadge badgeText="INVITE" />
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#18181B]">
            Activate Your Workspace
          </h1>
          <p className="text-xs sm:text-sm text-[#71717A]">
            Set your private password to access your IndiaCalling organization
          </p>
        </div>

        <Card className="shadow-[0_8px_30px_rgba(24,24,27,0.06)]">
          <CardContent className="p-6 sm:p-8">
            {error && (
              <div
                role="alert"
                className="mb-5 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#B91C1C] flex items-start gap-2.5"
              >
                <AlertTriangle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {submitSuccess ? (
              <div className="text-center py-6 space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A]">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="text-base font-semibold text-[#18181B]">Workspace Activated!</h2>
                <p className="text-xs sm:text-sm text-[#71717A]">
                  Redirecting you to your organization dashboard...
                </p>
              </div>
            ) : invitation ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Organization & Role Summary */}
                <div className="rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#71717A] font-medium">
                      <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Organization
                    </span>
                    <span className="font-semibold text-[#18181B] text-right truncate">
                      {invitation.organizationName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#71717A] font-medium">
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      Invited Email
                    </span>
                    <span className="font-mono text-[#18181B] text-right truncate">
                      {invitation.email}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs pt-2 border-t border-[#E4E4E7]">
                    <span className="inline-flex items-center gap-1.5 text-[#71717A] font-medium">
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Assigned Role
                    </span>
                    <Badge variant="orange" size="sm">
                      {invitation.role === 'ORGANIZATION_OWNER'
                        ? 'Organization Owner'
                        : invitation.role}
                    </Badge>
                  </div>
                </div>

                {/* Hidden username field aids password managers */}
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

                <FormField
                  label="Create New Password"
                  htmlFor="invite-password"
                  hint="At least 8 characters"
                  required
                >
                  <Input
                    id="invite-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    enterKeyHint="next"
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="p-1 rounded-md text-[#71717A] hover:text-[#18181B] transition-colors cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    }
                  />
                </FormField>

                <FormField label="Confirm Password" htmlFor="invite-confirm-password" required>
                  <Input
                    id="invite-confirm-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    enterKeyHint="done"
                    required
                    minLength={8}
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="p-1 rounded-md text-[#71717A] hover:text-[#18181B] transition-colors cursor-pointer"
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    }
                  />
                </FormField>

                <div className="flex items-center gap-2 text-xs text-[#71717A] pt-1">
                  <ShieldCheck className="h-4 w-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                  <span>Zero-plaintext password policy. Only you hold your credentials.</span>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={submitting}
                  rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                >
                  {submitting ? 'Setting Password...' : 'Activate & Enter Workspace'}
                </Button>
              </form>
            ) : (
              <div className="text-center py-4 space-y-3">
                <p className="text-xs text-[#71717A]">
                  This invitation link cannot be used. Please request a fresh invite or sign in.
                </p>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-[10px] bg-[#18181B] hover:bg-[#27272A] text-xs font-medium text-white transition-colors"
                >
                  Return to Login
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function InviteAcceptPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[#F4F4F5]">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#EA580C] border-t-transparent" />
        </div>
      }
    >
      <InviteAcceptContent />
    </Suspense>
  );
}
