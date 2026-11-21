'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building, Lock, Mail, User, Phone, ArrowRight, Sparkles } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

const INDUSTRIES = [
  'Real Estate',
  'Healthcare',
  'Hospitals and Clinics',
  'Education and EdTech',
  'Banking and Financial Services',
  'FinTech',
  'Insurance',
  'Gold and Jewellery',
  'Retail and E-commerce',
  'Automotive',
  'Travel and Hospitality',
  'Manufacturing',
  'Telecom',
  'Logistics',
  'B2B Services',
  'Professional Services',
  'Other',
];

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    organizationName: '',
    industry: 'Education and EdTech',
    phone: '',
  });
  const [agreed, setAgreed] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match. Please re-enter.');
      return;
    }

    if (!agreed) {
      toast.warning('Please accept the Terms of Service to proceed.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          password: formData.password,
          organizationName: formData.organizationName,
          industry: formData.industry,
          phone: formData.phone,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || data.error || 'Registration failed');
      }

      toast.success('Organization & Workspace registered successfully!');
      setTimeout(() => {
        window.location.href = data.targetUrl || '/dashboard';
      }, 500);
    } catch (err: any) {
      toast.error(err.message || 'Registration error');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent flex flex-col justify-center py-10 sm:px-6 lg:px-8 relative selection:bg-neutral-900 selection:text-white overflow-x-hidden">
      {/* Brand Logo Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-xl relative z-10 flex flex-col items-center">
        <Link href="/" className="mb-4 transition-transform duration-200 hover:scale-105">
          <IndiaCallingLogo size="lg" />
        </Link>
      </div>

      {/* Card Container */}
      <div className="mt-2 sm:mx-auto sm:w-full sm:max-w-xl relative z-10 px-4 sm:px-0">
        <div className="bg-white/95 backdrop-blur-xl py-8 px-6 sm:px-10 border border-slate-200/90 rounded-3xl shadow-xl">
          {/* Header */}
          <div className="flex flex-col items-center text-center mb-6">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-bold bg-neutral-100 text-neutral-800 border border-neutral-200">
              <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
              <span>Instant Workspace Setup</span>
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">
              Create Your Voice Portal
            </h2>
            <p className="mt-1 text-xs text-neutral-500 max-w-md font-medium">
              Register your organization to launch automated AI voice agents.
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {/* Row 1: Full Name & Business Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  Full Name <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="mt-1 relative rounded-xl">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                    <User className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="block w-full pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 placeholder-neutral-400 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-neutral-900 focus:bg-white transition-colors"
                    placeholder="Kalpataru Dash"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  Business Email <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="mt-1 relative rounded-xl">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="block w-full pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 placeholder-neutral-400 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-neutral-900 focus:bg-white transition-colors"
                    placeholder="name@company.com"
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Organization Name & Industry */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  Organization / Company <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="mt-1 relative rounded-xl">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                    <Building className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.organizationName}
                    onChange={(e) => setFormData({ ...formData, organizationName: e.target.value })}
                    className="block w-full pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 placeholder-neutral-400 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-neutral-900 focus:bg-white transition-colors"
                    placeholder="Acme Voice Corp"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  Industry Vertical <span className="text-[#FF6A00]">*</span>
                </label>
                <select
                  value={formData.industry}
                  onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-neutral-900 focus:bg-white transition-colors"
                >
                  {INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Phone Number */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
                Direct Contact Phone (Indian E.164)
              </label>
              <div className="mt-1 relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                  <Phone className="h-4 w-4" />
                </div>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="block w-full pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 placeholder-neutral-400 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-neutral-900 focus:bg-white transition-colors"
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            {/* Password & Confirm */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  Password <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="mt-1 relative rounded-xl">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type="password"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="block w-full pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 placeholder-neutral-400 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-neutral-900 focus:bg-white transition-colors"
                    placeholder="Min 8 characters"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  Confirm Password <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="mt-1 relative rounded-xl">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type="password"
                    required
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    className="block w-full pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 placeholder-neutral-400 text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-neutral-900 focus:bg-white transition-colors"
                    placeholder="Re-enter password"
                  />
                </div>
              </div>
            </div>

            {/* Terms checkbox */}
            <div className="flex items-start gap-2 pt-2">
              <input
                type="checkbox"
                id="agreed"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
              />
              <label htmlFor="agreed" className="text-xs text-neutral-600 leading-tight">
                I agree to the{' '}
                <Link href="/dashboard/terms" className="text-neutral-900 font-bold hover:underline">
                  Terms of Service &amp; Telephony Compliance
                </Link>{' '}
                and understand that calls adhere to TRAI calling window guidelines.
              </label>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-bold text-white bg-[#121214] hover:bg-black transition-all duration-150 active:scale-[0.98] shadow-xs disabled:opacity-50"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Create Organization Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-neutral-100 text-center">
            <p className="text-xs text-neutral-500">
              Already have an account?{' '}
              <Link href="/login" className="font-bold text-[#FF6A00] hover:underline transition-colors">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
