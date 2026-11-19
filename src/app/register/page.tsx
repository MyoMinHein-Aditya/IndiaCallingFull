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
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col justify-center py-10 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background warm glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-orange-100/40 rounded-full blur-3xl pointer-events-none" />

      {/* Brand Logo Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-xl relative z-10 flex flex-col items-center">
        <Link href="/" className="mb-4 transition-transform duration-200 hover:scale-105">
          <IndiaCallingLogo size="lg" />
        </Link>
      </div>

      {/* Card Container */}
      <div className="mt-2 sm:mx-auto sm:w-full sm:max-w-xl relative z-10 px-4 sm:px-0">
        <div className="bg-white py-8 px-6 sm:px-10 border border-[#EBE6DC] rounded-[28px] shadow-[0_12px_40px_rgba(0,0,0,0.04)]">
          {/* Header pill badge */}
          <div className="flex flex-col items-center text-center mb-6">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-[#FFF2E5] text-[#C2410C] border border-[#FFD8BF]">
              <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
              <span>Instant Client Workspace Setup</span>
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
              Create Your Voice Agent Portal
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-stone-500 max-w-md">
              Register your company to launch automated conversational cadences in your industry.
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {/* Row 1: Full Name & Business Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Full Name <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Kalpataru Dash"
                    className="w-full bg-[#F4F8FC] sm:bg-white border border-[#E2DDD5] rounded-xl pl-10 pr-3 py-2.5 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Business Email <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="kalpataru05aug@gmail.com"
                    className="w-full bg-[#F4F8FC] sm:bg-white border border-[#E2DDD5] rounded-xl pl-10 pr-3 py-2.5 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Company Name & Industry */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Company Name <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="relative">
                  <Building className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={formData.organizationName}
                    onChange={(e) => setFormData({ ...formData, organizationName: e.target.value })}
                    placeholder="NexusStudio"
                    className="w-full bg-[#F4F8FC] sm:bg-white border border-[#E2DDD5] rounded-xl pl-10 pr-3 py-2.5 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Industry / Sector <span className="text-[#FF6A00]">*</span>
                </label>
                <select
                  value={formData.industry}
                  onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                  className="w-full bg-white border border-[#E2DDD5] rounded-xl px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] transition-colors"
                >
                  {INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Contact Phone */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                Contact Phone (With Country Code) <span className="text-[#FF6A00]">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+91 91469 22610"
                  className="w-full bg-white border border-[#E2DDD5] rounded-xl pl-10 pr-3 py-2.5 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] transition-colors"
                />
              </div>
            </div>

            {/* Password & Confirm Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Password <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="••••••••••••"
                    className="w-full bg-white border border-[#E2DDD5] rounded-xl pl-10 pr-3 py-2.5 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Confirm Password <span className="text-[#FF6A00]">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    placeholder="••••••••••••"
                    className="w-full bg-white border border-[#FF6A00] rounded-xl pl-10 pr-3 py-2.5 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Checkbox: Terms of Service */}
            <div className="pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-stone-600">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 rounded border-[#E2DDD5] text-[#FF6A00] focus:ring-[#FF6A00]"
                />
                <span>
                  I accept the{' '}
                  <span className="text-[#FF6A00] font-medium hover:underline">
                    Terms of Service
                  </span>{' '}
                  and acknowledge the{' '}
                  <span className="text-[#FF6A00] font-medium hover:underline">
                    Privacy Policy
                  </span>
                  .
                </span>
              </label>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-xl bg-[#1E1E1E] hover:bg-black text-white font-semibold text-sm transition-all duration-150 active:scale-[0.98] shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <span className="tracking-wide uppercase text-xs font-bold">
                      Create Organization &amp; Workspace
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Bottom Link */}
          <div className="mt-6 pt-5 border-t border-[#EBE6DC] text-center">
            <p className="text-xs text-stone-500">
              Already have an account?{' '}
              <Link href="/login" className="font-semibold text-[#FF6A00] hover:underline">
                Sign In
              </Link>
              {' • '}
              <Link href="/login" className="text-stone-500 hover:text-stone-800">
                Admin Portal
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
