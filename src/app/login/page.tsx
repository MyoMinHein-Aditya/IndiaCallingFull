'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Wallet,
  Building2,
  PhoneCall,
  Info,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  Input,
  FormField,
  Badge,
  IndiaCallingLogo,
  useToast,
} from '@/components/ui';

export default function LoginPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || data.error || 'Login failed');
      }

      toast.success(`Welcome back, ${data.user.fullName}!`);
      setTimeout(() => {
        const dest = data.targetUrl || (data.role === 'SUPER_ADMIN' ? '/super-admin' : '/dashboard');
        window.location.href = dest;
      }, 300);
    } catch (err: any) {
      toast.error(err.message || 'Login error');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F4F4F5] text-[#18181B] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-6 bg-[#18181B] text-white p-10 xl:p-14 flex-col justify-between border-r border-[#27272A]">
        <div className="space-y-10">
          <Link href="/" className="inline-block focus-visible:outline-none">
            <IndiaCallingLogo size="lg" variant="dark" showBadge badgeText="ENTERPRISE" />
          </Link>

          <div className="space-y-4 max-w-lg">
            <Badge
              variant="orange"
              size="md"
              className="bg-[#EA580C]/15 border-[#EA580C]/40 text-[#FED7AA]"
            >
              Autonomous Voice Operations
            </Badge>
            <h1 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-tight">
              Control center for compliant Indian AI calling.
            </h1>
            <p className="text-sm xl:text-base text-[#A1A1AA] leading-relaxed">
              Manage regional voice agents, monitor real-time transcripts, enforce TRAI calling
              windows, and track every rupee in your organization ledger.
            </p>
          </div>

          <div className="space-y-3 max-w-lg">
            <div className="p-4 rounded-xl bg-[#27272A] border border-white/10 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-[10px] bg-[#18181B] border border-white/10 flex items-center justify-center text-[#16A34A] shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">TRAI Window &amp; DND Enforcement</h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
                  Campaign dispatch automatically respects 9 AM–9 PM IST calling hours and consent logs.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#27272A] border border-white/10 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-[10px] bg-[#18181B] border border-white/10 flex items-center justify-center text-[#EA580C] shrink-0">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">Prepaid Call-Wise INR Ledger</h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
                  Real-time balance reservation and deterministic per-minute settlement per organization.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#27272A] border border-white/10 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-[10px] bg-[#18181B] border border-white/10 flex items-center justify-center text-white shrink-0">
                <Building2 className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">Multi-Tenant RBAC &amp; Audit Trail</h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
                  Strict workspace isolation with role-scoped access for owners, admins, and operators.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Architectural Summary */}
        <div className="pt-8 border-t border-white/10 grid grid-cols-3 gap-4 max-w-lg">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">Calling Window</div>
            <div className="text-sm font-mono font-semibold text-white mt-1">09:00–21:00 IST</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">Settlement</div>
            <div className="text-sm font-mono font-semibold text-white mt-1">INR / Minute</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">Architecture</div>
            <div className="text-sm font-mono font-semibold text-[#4ADE80] mt-1">Tenant Isolated</div>
          </div>
        </div>
      </aside>

      {/* Right Authentication Form Area */}
      <main className="lg:col-span-7 xl:col-span-6 flex flex-col justify-center items-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex flex-col items-center lg:hidden text-center space-y-2">
            <Link href="/" className="focus-visible:outline-none">
              <IndiaCallingLogo size="lg" />
            </Link>
          </div>

          <Card className="shadow-[0_8px_30px_rgba(24,24,27,0.06)]">
            <CardContent className="p-6 sm:p-8">
              <div className="mb-6">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <Badge variant="neutral" size="sm">
                    Workspace Sign In
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#71717A]">
                    <PhoneCall className="w-3 h-3 text-[#EA580C]" aria-hidden="true" />
                    <span>IndiaCalling.ai</span>
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#18181B]">
                  Sign in to Your Workspace
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#71717A]">
                  Autonomous Voice Agent Operations &amp; Intelligence
                </p>
              </div>

              <form className="space-y-4" onSubmit={handleSubmit}>
                <FormField label="Business Email" htmlFor="login-email" required>
                  <Input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
                    placeholder="name@company.com"
                  />
                </FormField>

                <FormField label="Password" htmlFor="login-password" required>
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    enterKeyHint="done"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                    placeholder="••••••••"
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

                <div className="flex items-center justify-between text-xs pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer text-[#52525B] select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-[#E4E4E7] text-[#EA580C] focus:ring-[#EA580C]"
                    />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotHelp((prev) => !prev)}
                    aria-expanded={showForgotHelp}
                    className="font-medium text-[#71717A] hover:text-[#18181B] transition-colors cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>

                {showForgotHelp && (
                  <div
                    role="status"
                    className="p-3 rounded-[10px] bg-[#F4F4F5] border border-[#E4E4E7] text-xs text-[#52525B] flex items-start gap-2"
                  >
                    <Info className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Contact your organization administrator to issue a password reset invite, or
                      reach platform support at{' '}
                      <a
                        href="mailto:support@indiacalling.ai"
                        className="font-medium text-[#18181B] underline"
                      >
                        support@indiacalling.ai
                      </a>
                      .
                    </span>
                  </div>
                )}

                <div className="pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={loading}
                    rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
                  >
                    Sign In to Workspace
                  </Button>
                </div>
              </form>

              {/* Quick Sign-in Demo Workspace Accounts */}
              <div className="mt-6 pt-5 border-t border-[#E4E4E7] space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A] text-center">
                  Quick Sign-in Accounts
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('admin_verify@indiacalling.ai');
                      setPassword('SecurePassword123!');
                    }}
                    className="p-2.5 rounded-[10px] bg-[#F4F4F5] hover:bg-[#FFF7ED] border border-[#E4E4E7] hover:border-[#FED7AA] text-left transition-colors cursor-pointer"
                  >
                    <div className="font-semibold text-[#18181B] text-xs truncate">
                      RSRE Enterprise
                    </div>
                    <div className="text-[11px] font-mono text-[#71717A] truncate mt-0.5">
                      admin_verify@...
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('admin@edutech.io');
                      setPassword('Demo@123');
                    }}
                    className="p-2.5 rounded-[10px] bg-[#F4F4F5] hover:bg-[#FFF7ED] border border-[#E4E4E7] hover:border-[#FED7AA] text-left transition-colors cursor-pointer"
                  >
                    <div className="font-semibold text-[#18181B] text-xs truncate">
                      EduTech Global
                    </div>
                    <div className="text-[11px] font-mono text-[#71717A] truncate mt-0.5">
                      admin@edutech.io
                    </div>
                  </button>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-[#E4E4E7] text-center">
                <p className="text-xs sm:text-sm text-[#71717A]">
                  Don&apos;t have an account?{' '}
                  <Link
                    href="/register"
                    className="font-semibold text-[#EA580C] hover:text-[#C2410C] hover:underline transition-colors"
                  >
                    Register Workspace
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="text-center">
            <Link
              href="/"
              className="text-xs font-medium text-[#71717A] hover:text-[#18181B] transition-colors"
            >
              ← Back to IndiaCalling.ai home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
