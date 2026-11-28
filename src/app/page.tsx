'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  ShieldCheck,
  Building2,
  PhoneCall,
  Languages,
  Wallet,
  LineChart,
  Webhook,
  CheckCircle2,
  Sliders,
  UploadCloud,
  Activity,
  Menu,
  X,
  Lock,
  Clock,
  GraduationCap,
  HeartPulse,
  Landmark,
  Car,
  Truck,
} from 'lucide-react';
import { IndiaCallingLogo, Badge, Card, CardContent } from '@/components/ui';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Configure AI Voice & Prompt',
    description:
      'Define your agent persona, select Hindi, Hinglish, or Indian English voice models, attach knowledge context, and set structured post-call fields.',
    icon: Sliders,
  },
  {
    step: '02',
    title: 'Import Leads & Respect TRAI Windows',
    description:
      'Upload CSV lists or stream leads via API. Numbers are normalized to +91 E.164, scrubbed against DND rules, and scheduled inside 9 AM–9 PM IST windows.',
    icon: UploadCloud,
  },
  {
    step: '03',
    title: 'Monitor Live Calls & Conversions',
    description:
      'Inspect live call transcripts, automated lead qualification scores, CRM webhook deliveries, and exact per-minute INR wallet deductions.',
    icon: Activity,
  },
];

const BENTO_FEATURES = [
  {
    title: 'Indic Multilingual Voice Engines',
    description:
      'Natural Hindi, Hinglish, and Indian English speech synthesis with responsive turn-taking and barge-in handling tailored to regional accents.',
    icon: Languages,
    accent: 'orange' as const,
    span: 'lg:col-span-2',
  },
  {
    title: 'TRAI DND & Window Guardrails',
    description:
      'Automated enforcement of Indian telecom calling hours (9 AM–9 PM IST), DND registry checks, and auditable customer consent trails.',
    icon: ShieldCheck,
    accent: 'success' as const,
    span: 'lg:col-span-1',
  },
  {
    title: 'Tenant Data Isolation & RBAC',
    description:
      'Strict organization-level data boundaries with Owner, Admin, and Operator permissions plus immutable activity audit logs.',
    icon: Building2,
    accent: 'graphite' as const,
    span: 'lg:col-span-1',
  },
  {
    title: 'Transparent Call-Wise INR Ledger',
    description:
      'Prepaid INR wallet with pre-call balance reservation, exact duration-based settlement, and instant GST-ready transaction history.',
    icon: Wallet,
    accent: 'orange' as const,
    span: 'lg:col-span-2',
  },
  {
    title: 'Real-Time Transcripts & Lead Scoring',
    description:
      'Every conversation is transcribed turn-by-turn with structured intent extraction, sentiment classification, and disposition tagging.',
    icon: LineChart,
    accent: 'graphite' as const,
    span: 'lg:col-span-1',
  },
  {
    title: 'Instant CRM Webhook Sync',
    description:
      'Push verified call outcomes, recordings, and qualified lead payloads straight into your CRM, ERP, or internal webhooks in real time.',
    icon: Webhook,
    accent: 'success' as const,
    span: 'lg:col-span-2',
  },
];

const INDUSTRIES = [
  { name: 'Real Estate', detail: 'Site visit scheduling & buyer qualification', icon: Building2 },
  { name: 'Education & EdTech', detail: 'Admissions counseling & fee reminders', icon: GraduationCap },
  { name: 'Healthcare & Clinics', detail: 'Appointment confirmations & follow-ups', icon: HeartPulse },
  { name: 'BFSI & FinTech', detail: 'KYC nudges, renewals & EMI alerts', icon: Landmark },
  { name: 'Automotive', detail: 'Test drive booking & service reminders', icon: Car },
  { name: 'Retail & Logistics', detail: 'COD verification & delivery coordination', icon: Truck },
];

const WAVEFORM_BARS = [
  28, 46, 72, 54, 88, 64, 40, 78, 92, 58, 36, 68, 84, 48, 62, 34, 74, 52, 38, 60,
];

export default function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-dvh flex flex-col bg-[#F4F4F5] text-[#18181B] overflow-x-hidden">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-50 border-b border-[#E4E4E7] bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0 focus-visible:outline-none">
            <span className="hidden sm:inline-flex">
              <IndiaCallingLogo size="md" showBadge badgeText="ENTERPRISE" />
            </span>
            <span className="inline-flex sm:hidden">
              <IndiaCallingLogo size="sm" showBadge={false} />
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
            <a
              href="#features"
              className="text-sm font-medium text-[#71717A] hover:text-[#18181B] transition-colors"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-medium text-[#71717A] hover:text-[#18181B] transition-colors"
            >
              How It Works
            </a>
            <a
              href="#industries"
              className="text-sm font-medium text-[#71717A] hover:text-[#18181B] transition-colors"
            >
              Industries
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <Link
              href="/login"
              className="inline-flex items-center justify-center h-9 px-4 rounded-[10px] text-sm font-medium text-[#18181B] bg-white border border-[#E4E4E7] hover:bg-[#F4F4F5] hover:border-[#D4D4D8] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-[10px] text-sm font-medium text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors shadow-[0_1px_2px_rgba(24,24,27,0.08)]"
            >
              <span>Create Workspace</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex md:hidden items-center gap-2 shrink-0">
            <Link
              href="/login"
              className="inline-flex items-center justify-center h-8 px-3 rounded-[10px] text-xs font-medium text-[#18181B] bg-white border border-[#E4E4E7] whitespace-nowrap"
            >
              Sign In
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] border border-[#E4E4E7] bg-white text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E4E4E7] bg-white px-4 py-4 space-y-3">
            <nav aria-label="Mobile Primary" className="flex flex-col gap-1">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-[10px] text-sm font-medium text-[#18181B] hover:bg-[#F4F4F5]"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-[10px] text-sm font-medium text-[#18181B] hover:bg-[#F4F4F5]"
              >
                How It Works
              </a>
              <a
                href="#industries"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-[10px] text-sm font-medium text-[#18181B] hover:bg-[#F4F4F5]"
              >
                Industries
              </a>
            </nav>
            <div className="pt-2 border-t border-[#E4E4E7] grid grid-cols-2 gap-2">
              <Link
                href="/login"
                className="inline-flex items-center justify-center h-10 px-3 rounded-[10px] text-sm font-medium text-[#18181B] border border-[#E4E4E7] bg-white"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-[10px] text-sm font-medium text-white bg-[#EA580C] hover:bg-[#C2410C]"
              >
                <span>Create Workspace</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Split Hero Section */}
        <section className="border-b border-[#E4E4E7] bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy Column */}
              <div className="lg:col-span-6 space-y-6">
                <Badge variant="orange" size="md" dot>
                  Enterprise Voice AI Infrastructure for India
                </Badge>

                <h1
                  className="font-bold tracking-tight text-[#18181B] leading-[1.08]"
                  style={{ fontSize: 'clamp(2rem, 1.35rem + 2.4vw, 3.35rem)' }}
                >
                  Autonomous AI Voice Agents Built for Indian Businesses
                </h1>

                <p className="text-base sm:text-lg text-[#71717A] leading-relaxed max-w-xl">
                  Automate outbound qualification, appointment confirmations, and inbound support
                  with multilingual AI voice agents—backed by built-in TRAI window guardrails,
                  strict tenant isolation, and transparent per-minute INR billing.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Link
                    href="/register"
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-[10px] text-sm font-medium text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors shadow-[0_1px_2px_rgba(24,24,27,0.08)]"
                  >
                    <span>Create Workspace</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-[10px] text-sm font-medium text-[#18181B] bg-white border border-[#E4E4E7] hover:bg-[#F4F4F5] hover:border-[#D4D4D8] transition-colors"
                  >
                    <span>Sign In to Portal</span>
                  </Link>
                </div>

                {/* Operational Guardrail Highlights */}
                <div className="pt-4 border-t border-[#E4E4E7] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#52525B]">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                    <span className="font-medium">TRAI 9 AM–9 PM IST Guard</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                    <span className="font-medium">Isolated Tenant Workspaces</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#18181B] shrink-0" aria-hidden="true" />
                    <span className="font-medium">Call-Wise INR Settlement</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Graphite + White Operational UI Showcase Card */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-[#E4E4E7] bg-[#18181B] shadow-[0_16px_40px_-12px_rgba(24,24,27,0.18)] overflow-hidden">
                  {/* Top Bar: Live Agent Status */}
                  <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-[10px] bg-[#27272A] border border-white/10 flex items-center justify-center text-[#EA580C] shrink-0">
                        <PhoneCall className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-white truncate">
                          Priya • Admissions Desk
                        </div>
                        <div className="text-[11px] font-mono text-[#A1A1AA] truncate">
                          +91 98765 •••10 • hi-IN / en-IN
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#16A34A]/15 border border-[#16A34A]/30 text-[#4ADE80] text-[11px] font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
                        Live Session
                      </span>
                      <span className="px-2 py-1 rounded-lg bg-[#27272A] border border-white/10 text-xs font-mono text-white">
                        01:24
                      </span>
                    </div>
                  </div>

                  {/* Waveform & TRAI Compliance Strip */}
                  <div className="px-4 sm:px-5 py-4 bg-[#27272A] border-b border-white/10 space-y-3.5">
                    <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
                      <span className="font-medium text-white/90">Regional Speech Stream (Bilingual)</span>
                      <span className="font-mono">SIP / PCM 16kHz</span>
                    </div>

                    {/* Crisp Equalizer / Speech Waveform Bars */}
                    <div
                      className="h-12 flex items-end justify-between gap-1 px-3 py-2 rounded-[10px] bg-[#18181B] border border-white/5"
                      aria-hidden="true"
                    >
                      {WAVEFORM_BARS.map((height, idx) => (
                        <span
                          key={idx}
                          className={`flex-1 rounded-full ${
                            idx % 3 === 0
                              ? 'bg-[#EA580C]'
                              : idx % 3 === 1
                              ? 'bg-white/80'
                              : 'bg-[#71717A]'
                          }`}
                          style={{ height: `${height}%` }}
                        />
                      ))}
                    </div>

                    {/* TRAI & DND Guardrail Verification */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="flex items-center justify-between px-3 py-2 rounded-[10px] bg-[#18181B] border border-white/10">
                        <span className="text-[11px] text-[#A1A1AA]">TRAI Window</span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4ADE80]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                          Allowed (IST)
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-3 py-2 rounded-[10px] bg-[#18181B] border border-white/10">
                        <span className="text-[11px] text-[#A1A1AA]">DND Check</span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4ADE80]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                          Verified
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Crisp White Surface: Call Transcript Snippet & Extraction */}
                  <div className="p-4 sm:p-5 bg-white space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                        Real-Time Transcript
                      </span>
                      <Badge variant="orange" size="sm">
                        Barge-in Ready
                      </Badge>
                    </div>

                    <div className="space-y-2.5 text-xs sm:text-[13px]">
                      <div className="p-3 rounded-[10px] bg-[#F4F4F5] border border-[#E4E4E7]">
                        <div className="text-[11px] font-semibold text-[#EA580C] mb-0.5">
                          AI Agent (Priya)
                        </div>
                        <p className="text-[#18181B] leading-relaxed">
                          &ldquo;Namaste Rahul ji, main EduTech Global se Priya bol rahi hoon. Aapne
                          B.Tech admissions counseling ke liye callback request kiya tha—kya abhi
                          baat karna convenient rahega?&rdquo;
                        </p>
                      </div>

                      <div className="p-3 rounded-[10px] bg-white border border-[#E4E4E7]">
                        <div className="text-[11px] font-semibold text-[#71717A] mb-0.5">
                          Lead (Rahul Sharma)
                        </div>
                        <p className="text-[#18181B] leading-relaxed">
                          &ldquo;Haan bilkul, mujhe Kal dopahar 3 PM ka counselor slot book karna
                          tha.&rdquo;
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#E4E4E7] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="success" size="sm" dot>
                          Intent: Slot Booking
                        </Badge>
                        <Badge variant="neutral" size="sm">
                          CRM Webhook: Queued
                        </Badge>
                      </div>
                      <span className="font-mono text-[#71717A]">Ledger: Reserved INR</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="py-16 sm:py-20 border-b border-[#E4E4E7]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-10 sm:mb-12">
              <Badge variant="neutral" size="md" className="mb-3">
                Workflow
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">
                From workspace setup to live Indian voice operations in three steps
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#71717A] leading-relaxed">
                Designed for engineering, operations, and revenue teams that need predictable call
                execution without managing telecom plumbing.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {HOW_IT_WORKS_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.step} hoverable padding="lg" className="flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-5">
                        <div className="w-10 h-10 rounded-[10px] bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#EA580C]">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#71717A] px-2.5 py-1 rounded-lg bg-[#F4F4F5] border border-[#E4E4E7]">
                          STEP {item.step}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-[#18181B] mb-2">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#71717A] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Features Bento Grid */}
        <section id="features" className="py-16 sm:py-20 bg-white border-b border-[#E4E4E7]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-10 sm:mb-12">
              <Badge variant="orange" size="md" className="mb-3">
                Platform Capabilities
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">
                Enterprise voice architecture engineered for compliance and control
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#71717A] leading-relaxed">
                Every tenant runs with isolated data, deterministic billing controls, and Indian
                telephony guardrails out of the box.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {BENTO_FEATURES.map((feature) => {
                const Icon = feature.icon;
                const iconStyle =
                  feature.accent === 'orange'
                    ? 'bg-[#FFF7ED] border-[#FED7AA] text-[#EA580C]'
                    : feature.accent === 'success'
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A]'
                    : 'bg-[#F4F4F5] border-[#E4E4E7] text-[#18181B]';

                return (
                  <Card
                    key={feature.title}
                    hoverable
                    className={`bg-[#FAFAFA] hover:bg-white transition-colors ${feature.span}`}
                  >
                    <CardContent className="p-6">
                      <div
                        className={`w-10 h-10 rounded-[10px] border flex items-center justify-center mb-4 ${iconStyle}`}
                      >
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <h3 className="text-base font-semibold text-[#18181B] mb-2">
                        {feature.title}
                      </h3>
                      <p className="text-sm text-[#71717A] leading-relaxed">
                        {feature.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Industries Section */}
        <section id="industries" className="py-16 sm:py-20 border-b border-[#E4E4E7]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <Badge variant="neutral" size="md" className="mb-3">
                  Industry Verticals
                </Badge>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">
                  Built for high-volume Indian enterprise workflows
                </h2>
              </div>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#EA580C] hover:text-[#C2410C] transition-colors shrink-0"
              >
                <span>Select your vertical on signup</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {INDUSTRIES.map((industry) => {
                const Icon = industry.icon;
                return (
                  <Card key={industry.name} padding="md" hoverable>
                    <div className="flex items-start gap-3.5">
                      <div className="w-9 h-9 rounded-[10px] bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center text-[#18181B] shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[#18181B]">{industry.name}</h3>
                        <p className="text-xs text-[#71717A] mt-0.5 leading-relaxed">
                          {industry.detail}
                        </p>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Dark Graphite Bottom CTA Band */}
        <section className="py-16 sm:py-20 bg-[#18181B] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="rounded-2xl bg-[#27272A] border border-white/10 p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#FED7AA]">
                  <Bot className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                  <span>Instant Multi-Tenant Provisioning</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Ready to automate your voice operations?
                </h2>
                <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
                  Create your organization workspace, configure your first Hindi or English AI
                  voice agent, and launch compliant campaigns from a unified operational ledger.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-[10px] text-sm font-medium text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors"
                >
                  <span>Create Workspace</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center h-11 px-5 rounded-[10px] text-sm font-medium text-white bg-[#18181B] border border-white/15 hover:bg-white/10 transition-colors"
                >
                  Sign In to Portal
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Structured Footer */}
      <footer className="border-t border-[#E4E4E7] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <IndiaCallingLogo size="sm" />
            <p className="text-xs text-[#71717A]">
              Enterprise Conversational Voice Infrastructure for Indian Businesses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#71717A]">
            <a href="#features" className="hover:text-[#18181B] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#18181B] transition-colors">
              How It Works
            </a>
            <a href="#industries" className="hover:text-[#18181B] transition-colors">
              Industries
            </a>
            <Link href="/login" className="hover:text-[#18181B] transition-colors">
              Sign In
            </Link>
            <Link href="/register" className="text-[#EA580C] hover:text-[#C2410C] transition-colors">
              Create Workspace
            </Link>
          </div>

          <div className="text-xs text-[#71717A]">
            © {new Date().getFullYear()} IndiaCalling.ai. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
