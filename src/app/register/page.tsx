'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Lock,
  Mail,
  User,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  Input,
  Select,
  FormField,
  Badge,
  IndiaCallingLogo,
  IndiaPhoneInput,
  extract10Digits,
  isValidIndiaMobile,
  useToast,
} from '@/components/ui';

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
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const phoneDigits = extract10Digits(formData.phone);
  const phoneError =
    submitted && phoneDigits.length > 0 && !isValidIndiaMobile(phoneDigits)
      ? 'Enter a valid 10-digit Indian mobile number starting with 6–9.'
      : undefined;

  const confirmMismatch =
    submitted && formData.confirmPassword.length > 0 && formData.password !== formData.confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);

    if (formData.password.length < 8) {
      toast.error('Password must be at least 8 characters long.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match. Please re-enter.');
      return;
    }

    if (phoneDigits.length > 0 && !isValidIndiaMobile(phoneDigits)) {
      toast.error('Please enter a valid 10-digit Indian mobile number or leave it blank.');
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
    <div className="min-h-dvh bg-[#F4F4F5] text-[#18181B] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 bg-[#18181B] text-white p-10 xl:p-12 flex-col justify-between border-r border-[#27272A]">
        <div className="space-y-9">
          <Link href="/" className="inline-block focus-visible:outline-none">
            <IndiaCallingLogo size="lg" variant="dark" showBadge badgeText="ENTERPRISE" />
          </Link>

          <div className="space-y-4">
            <Badge
              variant="orange"
              size="md"
              className="bg-[#EA580C]/15 border-[#EA580C]/40 text-[#FED7AA]"
            >
              Instant Workspace Setup
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-white leading-tight">
              Launch your organization&apos;s AI voice portal in minutes.
            </h1>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Provision an isolated tenant environment tailored to your industry vertical with
              pre-configured compliance controls and INR billing.
            </p>
          </div>

          <div className="rounded-xl bg-[#27272A] border border-white/10 p-5 space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Included in every workspace
            </div>
            <ul className="space-y-3 text-sm text-white/90">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Dedicated tenant isolation with Organization Owner role</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Hindi, Hinglish &amp; Indian English voice agent templates</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Automated TRAI calling window &amp; DND compliance checks</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Prepaid INR wallet with real-time call-wise ledger</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex items-center gap-2.5 text-xs text-[#A1A1AA]">
          <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
          <span>Encrypted credentials &amp; zero-plaintext password storage.</span>
        </div>
      </aside>

      {/* Right Registration Form Area */}
      <main className="lg:col-span-7 flex flex-col justify-center items-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-xl space-y-5">
          {/* Mobile Brand Header */}
          <div className="flex flex-col items-center lg:hidden text-center">
            <Link href="/" className="focus-visible:outline-none">
              <IndiaCallingLogo size="lg" />
            </Link>
          </div>

          <Card className="shadow-[0_8px_30px_rgba(24,24,27,0.06)]">
            <CardContent className="p-6 sm:p-8">
              <div className="mb-6">
                <Badge variant="orange" size="sm" icon={<Sparkles className="w-3 h-3" aria-hidden="true" />}>
                  Instant Workspace Setup
                </Badge>
                <h2 className="mt-2.5 text-xl sm:text-2xl font-bold tracking-tight text-[#18181B]">
                  Create Your Voice Portal
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#71717A]">
                  Register your organization to launch automated AI voice agents.
                </p>
              </div>

              <form className="space-y-4" onSubmit={handleSubmit}>
                {/* Row 1: Full Name & Business Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Full Name" htmlFor="reg-fullname" required>
                    <Input
                      id="reg-fullname"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      enterKeyHint="next"
                      required
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      leftIcon={<User className="h-4 w-4" aria-hidden="true" />}
                      placeholder="Kalpataru Dash"
                    />
                  </FormField>

                  <FormField label="Business Email" htmlFor="reg-email" required>
                    <Input
                      id="reg-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      spellCheck={false}
                      enterKeyHint="next"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
                      placeholder="name@company.com"
                    />
                  </FormField>
                </div>

                {/* Row 2: Organization Name & Industry */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Organization / Company" htmlFor="reg-org" required>
                    <Input
                      id="reg-org"
                      name="organizationName"
                      type="text"
                      autoComplete="organization"
                      enterKeyHint="next"
                      required
                      value={formData.organizationName}
                      onChange={(e) =>
                        setFormData({ ...formData, organizationName: e.target.value })
                      }
                      leftIcon={<Building2 className="h-4 w-4" aria-hidden="true" />}
                      placeholder="Acme Voice Corp"
                    />
                  </FormField>

                  <FormField label="Industry Vertical" htmlFor="reg-industry" required>
                    <Select
                      id="reg-industry"
                      name="industry"
                      value={formData.industry}
                      onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                      options={INDUSTRIES.map((ind) => ({ value: ind, label: ind }))}
                    />
                  </FormField>
                </div>

                {/* Phone Number */}
                <FormField label="Direct Contact Phone (Indian E.164)" htmlFor="reg-phone">
                  <IndiaPhoneInput
                    id="reg-phone"
                    name="phone"
                    value={formData.phone}
                    onChange={(val) => setFormData({ ...formData, phone: val })}
                    error={phoneError}
                  />
                </FormField>

                {/* Password & Confirm */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    label="Password"
                    htmlFor="reg-password"
                    hint="Minimum 8 characters"
                    required
                  >
                    <Input
                      id="reg-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      enterKeyHint="next"
                      minLength={8}
                      required
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                      placeholder="Min 8 characters"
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

                  <FormField
                    label="Confirm Password"
                    htmlFor="reg-confirm-password"
                    error={confirmMismatch ? 'Passwords do not match.' : undefined}
                    required
                  >
                    <Input
                      id="reg-confirm-password"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      enterKeyHint="done"
                      minLength={8}
                      required
                      error={confirmMismatch}
                      value={formData.confirmPassword}
                      onChange={(e) =>
                        setFormData({ ...formData, confirmPassword: e.target.value })
                      }
                      leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                      placeholder="Re-enter password"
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
                </div>

                {/* Terms checkbox */}
                <div className="flex items-start gap-2.5 pt-1">
                  <input
                    type="checkbox"
                    id="agreed"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#E4E4E7] text-[#EA580C] focus:ring-[#EA580C]"
                  />
                  <label htmlFor="agreed" className="text-xs text-[#52525B] leading-relaxed">
                    I agree to the{' '}
                    <Link
                      href="/dashboard/terms"
                      className="text-[#18181B] font-semibold hover:underline"
                    >
                      Terms of Service &amp; Telephony Compliance
                    </Link>{' '}
                    and understand that calls adhere to TRAI calling window guidelines.
                  </label>
                </div>

                {/* Submit Button */}
                <div className="pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={loading}
                    rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
                  >
                    Create Organization Workspace
                  </Button>
                </div>
              </form>

              <div className="mt-6 pt-5 border-t border-[#E4E4E7] text-center">
                <p className="text-xs sm:text-sm text-[#71717A]">
                  Already have an account?{' '}
                  <Link
                    href="/login"
                    className="font-semibold text-[#EA580C] hover:text-[#C2410C] hover:underline transition-colors"
                  >
                    Sign In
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
