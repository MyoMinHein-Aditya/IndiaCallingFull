'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="min-h-screen bg-transparent flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative selection:bg-neutral-900 selection:text-white overflow-x-hidden">
      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 flex flex-col items-center">
        <Link href="/" className="mb-4 transition-transform duration-200 hover:scale-105">
          <IndiaCallingLogo size="lg" />
        </Link>
        <h2 className="text-center text-2xl font-extrabold tracking-tight text-neutral-900">
          Sign in to Your Workspace
        </h2>
        <p className="mt-1 text-center text-xs text-neutral-500 font-medium">
          Autonomous Voice Agent Operations &amp; Intelligence
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4 sm:px-0">
        <div className="bg-white/95 backdrop-blur-xl py-8 px-6 shadow-xl rounded-3xl sm:px-10 border border-slate-200/90">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
                Business Email <span className="text-[#FF6A00]">*</span>
              </label>
              <div className="mt-1.5 relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 placeholder-neutral-400 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-neutral-900 focus:bg-white transition-colors"
                  placeholder="name@company.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
                Password <span className="text-[#FF6A00]">*</span>
              </label>
              <div className="mt-1.5 relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-10 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 placeholder-neutral-400 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-neutral-900 focus:bg-white transition-colors"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-400 hover:text-neutral-600 transition-colors focus:outline-hidden cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-neutral-500" />
                  ) : (
                    <Eye className="h-4 w-4 text-neutral-400" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-neutral-600">
                <input
                  type="checkbox"
                  className="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                />
                Remember me
              </label>
              <a href="#" className="font-semibold text-neutral-700 hover:text-black transition-colors">
                Forgot password?
              </a>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-bold text-white bg-[#121214] hover:bg-black transition-all duration-150 active:scale-[0.98] shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Sign In to Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Quick Demo Workspace Fill Options */}
          <div className="mt-4 pt-4 border-t border-neutral-100 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 text-center">
              Quick Sign-in Accounts
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setEmail('admin_verify@indiacalling.ai');
                  setPassword('SecurePassword123!');
                }}
                className="p-2 rounded-xl bg-slate-50 hover:bg-orange-50 border border-slate-200/80 hover:border-orange-200 text-left transition-colors cursor-pointer"
              >
                <div className="font-bold text-slate-800 text-[11px] truncate">RSRE Enterprise</div>
                <div className="text-[10px] text-slate-400 truncate">admin_verify@...</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@edutech.io');
                  setPassword('Demo@123');
                }}
                className="p-2 rounded-xl bg-slate-50 hover:bg-orange-50 border border-slate-200/80 hover:border-orange-200 text-left transition-colors cursor-pointer"
              >
                <div className="font-bold text-slate-800 text-[11px] truncate">EduTech Global</div>
                <div className="text-[10px] text-slate-400 truncate">admin@edutech.io</div>
              </button>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-neutral-100 text-center">
            <p className="text-xs text-neutral-500">
              Don&apos;t have an account?{' '}
              <Link href="/register" className="font-bold text-[#FF6A00] hover:underline transition-colors">
                Register Workspace
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
