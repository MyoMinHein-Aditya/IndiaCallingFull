'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, CheckCircle2, AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { Suspense } from 'react';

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
      <div className="flex h-screen items-center justify-center bg-[#FAF7F2]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
          <p className="text-xs text-stone-500 font-medium">Validating Secure Workspace Invitation...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-orange-100/50 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 flex flex-col items-center">
        <IndiaCallingLogo className="h-9 w-auto" />
        <h2 className="mt-5 text-center text-xl font-bold tracking-tight text-stone-900">
          Activate Your Workspace
        </h2>
        <p className="mt-1 text-center text-xs text-stone-600">
          Set your private password to access your India Calling organization
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="bg-white py-8 px-6 shadow-xl shadow-stone-200/50 border border-stone-200 sm:rounded-2xl sm:px-10">
          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
              <div>{error}</div>
            </div>
          )}

          {submitSuccess ? (
            <div className="text-center py-6 space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-stone-900">Workspace Activated!</h3>
              <p className="text-xs text-stone-600">
                Redirecting you to your organization dashboard...
              </p>
            </div>
          ) : invitation ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Organization Badge */}
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-500 font-medium">Organization:</span>
                  <span className="font-bold text-stone-900">{invitation.organizationName}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-500 font-medium">Admin Email:</span>
                  <span className="font-mono text-stone-800">{invitation.email}</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-stone-200/60">
                  <span className="text-stone-500 font-medium">Role:</span>
                  <span className="font-semibold text-[#FF6A00]">
                    {invitation.role === 'ORGANIZATION_OWNER' ? 'Organization Owner' : invitation.role}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Create New Password *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 pl-10 pr-4 py-2 text-xs text-stone-900 focus:border-[#FF6A00] focus:ring-1 focus:ring-[#FF6A00] focus:outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 pl-10 pr-4 py-2 text-xs text-stone-900 focus:border-[#FF6A00] focus:ring-1 focus:ring-[#FF6A00] focus:outline-none transition"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-stone-500 pt-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                <span>Zero-plaintext password policy. Only you hold your credentials.</span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] text-white text-xs font-bold py-2.5 shadow-md shadow-[#FF6A00]/25 transition disabled:opacity-50 mt-2"
              >
                {submitting ? 'Setting Password...' : 'Activate & Enter Workspace'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="text-center py-4">
              <a
                href="/login"
                className="inline-block rounded-xl bg-stone-800 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-700 transition"
              >
                Return to Login
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InviteAcceptPage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-[#FAF7F2]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
      </div>
    }>
      <InviteAcceptContent />
    </Suspense>
  );
}
