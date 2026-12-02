import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { SiteHeader, type NavLink } from '@/components/landing/SiteHeader';
import { LinkButton } from '@/components/landing/LinkButton';
import { HeroComposition } from '@/components/landing/HeroComposition';
import { ArchitecturalScene } from '@/components/landing/ArchitecturalScene';
import { CallingWindowExplorer } from '@/components/landing/CallingWindowExplorer';
import { RoleMatrix } from '@/components/landing/RoleMatrix';
import { LandingStyles } from '@/components/landing/LandingStyles';
import { AlwaysOnStage } from '@/components/landing/AlwaysOnStage';
import { MissedCallGame } from '@/components/landing/MissedCallGame';
import { Reveal } from '@/components/ui/Reveal';
import {
  SUPPORTED_LANGUAGES,
  SUPPORTED_LLM_PROVIDERS,
  SUPPORTED_STT_PROVIDERS,
  SUPPORTED_TELEPHONY_PROVIDERS,
} from '@/lib/services/providerCatalog';
import { APPROVED_VOICE_LIST, FIXED_TTS_MODEL } from '@/lib/services/voiceRegistry';

/** Starter plan price, rupees per billable minute. Change this one line to reprice the page. */
const STARTER_RATE_INR = 6;

export const metadata: Metadata = {
  title: 'IndiaCalling.ai — AI voice agents for Indian businesses',
  description:
    'Inbound and outbound AI voice calling in Indian languages, with TRAI calling windows, consent and suppression checks, team workspaces and billing in INR.',
};

/* ------------------------------------------------------------------ */
/* Facts taken from the codebase, never hand-typed                     */
/* ------------------------------------------------------------------ */

const clean = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, '').trim();

const INDIC_LANGUAGES = SUPPORTED_LANGUAGES.filter((l) => l.region === 'India');
const GLOBAL_LANGUAGES = SUPPORTED_LANGUAGES.filter((l) => l.region === 'International');
const LLM_PROVIDERS = SUPPORTED_LLM_PROVIDERS.map((p) => ({
  name: clean(p.name),
  models: p.models.map((m) => m.name),
}));
const DEFAULT_MODEL =
  SUPPORTED_LLM_PROVIDERS[0]?.models.find((m) => m.recommended)?.name ??
  SUPPORTED_LLM_PROVIDERS[0]?.models[0]?.name ??
  '';
const STT_PROVIDERS = SUPPORTED_STT_PROVIDERS.map((p) => clean(p.name));
const TELEPHONY = SUPPORTED_TELEPHONY_PROVIDERS.map((t) => clean(t.name));
const VOICES = APPROVED_VOICE_LIST;
const TTS_MODEL_LABEL = FIXED_TTS_MODEL === 'eleven_multilingual_v2' ? 'ElevenLabs Multilingual v2' : FIXED_TTS_MODEL;

const NAV: NavLink[] = [
  { href: '#product', label: 'Product' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#agents', label: 'Agents' },
  { href: '#compliance', label: 'Compliance' },
  { href: '#pricing', label: 'Pricing' },
];

/* ------------------------------------------------------------------ */
/* Small server-side building blocks                                   */
/* ------------------------------------------------------------------ */

function Container({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1240px] px-5 sm:px-8 ${className}`}>{children}</div>;
}

function SectionLabel({ index, children }: { index: string; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-[13px] text-[#6E6556]">
      <span className="font-display text-[#E65C00] tabular-nums">{index}</span>
      <span className="h-px w-8 bg-[#D6CCB9]" aria-hidden="true" />
      {children}
    </p>
  );
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2
      id={id}
      className="mt-5 font-display text-[34px] leading-[1.08] text-[#17150F] sm:text-[44px] lg:text-[52px]"
    >
      {children}
    </h2>
  );
}

function Sparkle({ className = '', size = 12, delay = '0s' }: { className?: string; size?: number; delay?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`ic-twinkle pointer-events-none absolute text-[#FF6A00] ${className}`}
      style={{ animationDelay: delay }}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0Z" fill="currentColor" opacity="0.8" />
    </svg>
  );
}

const PLAN_FEATURES = [
  'Voice agents in Indian languages with approved voices',
  'Inbound and outbound calling with campaign retries',
  'Lead import, call transcripts and recordings',
  'Appointments captured from calls',
  'Calling window, suppression list and consent checks',
  'Five workspace roles and an audit log',
  'Usage per call and GST invoices',
];

function PlanFeatures() {
  return (
    <ul className="mt-6 flex-1 space-y-2.5 text-[13px] text-[#3E3830]">
      {PLAN_FEATURES.map((f) => (
        <li key={f} className="flex gap-2.5">
          <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#E65C00]" aria-hidden="true" />
          {f}
        </li>
      ))}
    </ul>
  );
}

function enter(ms: number): React.CSSProperties {
  return { animationDelay: `${ms}ms` };
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function HomePage() {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen overflow-x-clip text-[#17150F]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-[10px] focus:bg-[#0C0D11] focus:px-4 focus:py-2 focus:text-sm focus:text-[#FFFDF8]"
      >
        Skip to content
      </a>

      <LandingStyles />
      <SiteHeader links={NAV} />

      <main id="main">
        {/* ---------------------------------------------------------- Hero */}
        <section aria-labelledby="hero-title" className="relative">
          <Sparkle className="left-[46%] top-10 hidden xl:block" size={14} delay="0s" />
          <Sparkle className="left-[3%] top-[62%] hidden sm:block" size={10} delay="1.2s" />
          <Sparkle className="right-[6%] top-6 hidden sm:block" size={12} delay="2.1s" />
          <Container className="grid gap-12 pb-20 pt-10 sm:pt-16 lg:pb-28 xl:grid-cols-12 xl:items-center xl:gap-10">
            <div className="xl:col-span-5">
              <p
                className="inline-flex items-center gap-2 rounded-full border border-[#E6DFD1] bg-[#FFFDF8]/70 px-3 py-1 text-[12px] text-[#6E6556] animate-ic-fade-up"
                style={enter(0)}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF6A00]" aria-hidden="true" />
                AI voice calling for Indian businesses
              </p>
              <h1
                id="hero-title"
                className="mt-6 font-display text-[44px] leading-[1.02] tracking-[-0.02em] text-[#17150F] sm:text-[60px] xl:text-[64px] animate-ic-fade-up"
                style={enter(70)}
              >
                Voice agents that know when to call,{' '}
                <span className="text-[#8A7F6E]">and what to say.</span>
              </h1>
              <p
                className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-[#6E6556] animate-ic-fade-up"
                style={enter(140)}
              >
                IndiaCalling places and answers calls in Hindi, English and other Indian languages. Every
                number is checked against your calling rules before it is dialled, and every outcome lands
                back in your leads.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3 animate-ic-fade-up" style={enter(210)}>
                <LinkButton href="/register" size="lg">
                  Create workspace
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
                <LinkButton href="/login" size="lg" variant="outline">
                  Sign in
                </LinkButton>
              </div>
              <ul
                className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-[#6E6556] animate-ic-fade-up"
                style={enter(260)}
              >
                {['Inbound and outbound', 'TRAI calling windows', 'Billed in INR'].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span className="h-px w-3 bg-[#D6CCB9]" aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            <div className="xl:col-span-7">
              <HeroComposition voice={VOICES[0]?.name ?? 'Zara'} model={DEFAULT_MODEL} />
            </div>
          </Container>
        </section>

        {/* ------------------------------------------------------ Product */}
        <section id="product" aria-labelledby="product-title" className="scroll-mt-20 border-t border-[#E6DFD1] py-20 lg:py-28">
          <Container>
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <SectionLabel index="01">What IndiaCalling does</SectionLabel>
                <SectionTitle id="product-title">
                  A calling team that follows the rules, writes everything down and never forgets a follow-up.
                </SectionTitle>
              </div>
              <div className="lg:col-span-4 lg:col-start-9 lg:pt-12">
                <p className="text-[15px] leading-relaxed text-[#6E6556]">
                  You describe the conversation once. IndiaCalling turns it into a voice agent, calls your
                  leads or answers your line, and records what happened: the transcript, the recording, the
                  outcome and any appointment that was agreed.
                </p>
                <p className="mt-6 text-[13px] font-medium text-[#17150F]">Built for teams in</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {[
                    'Real estate',
                    'Education',
                    'Healthcare',
                    'Financial services',
                    'Insurance',
                    'Retail',
                    'Automotive',
                    'Travel',
                  ].map((i) => (
                    <li
                      key={i}
                      className="rounded-full border border-[#E6DFD1] bg-[#FFFDF8]/70 px-3 py-1 text-[12px] text-[#544C40]"
                    >
                      {i}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-16 grid border-t border-[#D6CCB9] md:grid-cols-3">
              {[
                {
                  title: 'Outbound and inbound',
                  body: 'Campaigns work through your leads one call at a time with retries you control. Inbound agents answer with their own greeting.',
                },
                {
                  title: 'Telecom compliance',
                  body: 'Calling windows, the suppression list, consent records and DLT status are checked on the server before a number is dialled.',
                },
                {
                  title: 'Workspaces for each team',
                  body: 'Every organisation gets its own isolated workspace, five roles, an audit log and billing in rupees.',
                },
              ].map((p, i) => (
                <div
                  key={p.title}
                  className={`py-8 md:px-8 ${i === 0 ? 'md:pl-0' : 'border-t border-[#E6DFD1] md:border-l md:border-t-0'}`}
                >
                  <h3 className="font-display text-2xl text-[#17150F]">{p.title}</h3>
                  <p className="mt-3 text-[14px] leading-relaxed text-[#6E6556]">{p.body}</p>
                </div>
              ))}
            </div>
          </Container>
        </section>

        <AlwaysOnStage indicCount={INDIC_LANGUAGES.length} />

        {/* ------------------------------------------------- How it works */}
        <section
          id="how-it-works"
          aria-labelledby="how-title"
          className="scroll-mt-20 border-y border-[#E6DFD1] bg-[#EDE6D8]/55 py-20 lg:py-28"
        >
          <Container>
            <Reveal>
              <div className="max-w-2xl">
                <SectionLabel index="02">How it works</SectionLabel>
                <SectionTitle id="how-title">From a spreadsheet of leads to booked conversations.</SectionTitle>
              </div>
            </Reveal>

            <ol className="mt-16 grid gap-px overflow-hidden rounded-[22px] border border-[#E6DFD1] bg-[#E6DFD1] sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  title: 'Upload leads',
                  body: 'Import a CSV or add leads one by one. Every number is normalised to the +91 format.',
                  where: 'Leads',
                },
                {
                  title: 'Configure an agent',
                  body: 'Write the goal and script, pick a language, voice and model, and add a knowledge base for answers.',
                  where: 'Agents',
                },
                {
                  title: 'Call inside the window',
                  body: 'Start a campaign. Calls go out one at a time, only within the allowed hours, with retries on no answer.',
                  where: 'Campaigns',
                },
                {
                  title: 'Outcomes sync back',
                  body: 'Transcripts, recordings, lead status and appointments are saved against each lead as the call ends.',
                  where: 'Call history, appointments',
                },
              ].map((s, i) => (
                <li
                  key={s.title}
                  className="group flex flex-col bg-[#FAF7F0] p-6 transition-colors duration-300 ease-calm hover:bg-[#FFFDF8] sm:p-7"
                >
                  <span className="font-display text-5xl leading-none text-[#D6CCB9] transition-colors duration-300 ease-calm group-hover:text-[#E65C00] tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-10 text-[17px] font-semibold text-[#17150F]">{s.title}</h3>
                  <p className="mt-2 flex-1 text-[14px] leading-relaxed text-[#6E6556]">{s.body}</p>
                  <p className="mt-6 text-[12px] text-[#A3998A]">In the app: {s.where}</p>
                </li>
              ))}
            </ol>
          </Container>
        </section>

        {/* ------------------------------------------------------- Agents */}
        <section id="agents" aria-labelledby="agents-title" className="scroll-mt-20 py-20 lg:py-28">
          <Container>
            <div className="grid gap-14 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <div className="lg:sticky lg:top-28">
                  <SectionLabel index="03">AI agents</SectionLabel>
                  <SectionTitle id="agents-title">Speaks the way your customers do.</SectionTitle>
                  <p className="mt-6 text-[15px] leading-relaxed text-[#6E6556]">
                    Each agent has its own language, voice, model and script. These are the options
                    available in the agent studio today.
                  </p>
                  <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-[#D6CCB9] pt-6">
                    {[
                      { n: INDIC_LANGUAGES.length, l: 'Indian languages' },
                      { n: VOICES.length, l: 'Approved voices' },
                      { n: LLM_PROVIDERS.length, l: 'Model providers' },
                    ].map((s) => (
                      <div key={s.l}>
                        <dt className="text-[12px] text-[#6E6556]">{s.l}</dt>
                        <dd className="mt-1 font-display text-4xl text-[#17150F] tabular-nums">{s.n}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>

              <div className="lg:col-span-8">
                <h3 className="text-[13px] font-medium text-[#17150F]">Indian languages</h3>
                <ul className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[22px] border border-[#E6DFD1] bg-[#E6DFD1] sm:grid-cols-3 md:grid-cols-4">
                  {INDIC_LANGUAGES.map((l) => (
                    <li
                      key={l.code}
                      lang={l.code}
                      className="bg-[#FFFDF8] px-4 py-5 transition-colors duration-200 hover:bg-[#FAF7F0]"
                    >
                      <span className="block text-[22px] leading-tight text-[#17150F]">{l.nativeName}</span>
                      <span lang="en" className="mt-1 block text-[12px] text-[#6E6556]">
                        {l.name}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-[13px] text-[#6E6556]">
                  Also available: {GLOBAL_LANGUAGES.map((l) => l.name).join(', ')}.
                </p>

                <div className="mt-14 grid gap-10 border-t border-[#D6CCB9] pt-10 md:grid-cols-2">
                  <div>
                    <h3 className="font-display text-2xl text-[#17150F]">Voices</h3>
                    <p className="mt-2 text-[13px] text-[#6E6556]">
                      Four approved voices on {TTS_MODEL_LABEL}, checked on the server.
                    </p>
                    <ul className="mt-5 divide-y divide-[#E6DFD1] border-y border-[#E6DFD1]">
                      {VOICES.map((v) => (
                        <li key={v.key} className="flex items-baseline justify-between gap-4 py-3">
                          <span className="text-[15px] font-medium text-[#17150F]">{v.name}</span>
                          <span className="text-right text-[13px] text-[#6E6556]">
                            {v.description}
                            <span className="ml-2 capitalize text-[#A3998A]">{v.gender}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="font-display text-2xl text-[#17150F]">Language models</h3>
                    <p className="mt-2 text-[13px] text-[#6E6556]">New agents start on {DEFAULT_MODEL}.</p>
                    <ul className="mt-5 divide-y divide-[#E6DFD1] border-y border-[#E6DFD1]">
                      {LLM_PROVIDERS.map((p) => (
                        <li key={p.name} className="py-3">
                          <span className="text-[15px] font-medium text-[#17150F]">{p.name}</span>
                          <span className="mt-0.5 block text-[12px] text-[#6E6556]">{p.models.join(', ')}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="font-display text-2xl text-[#17150F]">Speech recognition</h3>
                    <p className="mt-3 text-[14px] leading-relaxed text-[#6E6556]">{STT_PROVIDERS.join(', ')}.</p>
                  </div>
                  <div>
                    <h3 className="font-display text-2xl text-[#17150F]">Telephony</h3>
                    <p className="mt-3 text-[14px] leading-relaxed text-[#6E6556]">{TELEPHONY.join(', ')}.</p>
                  </div>
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* ------------------------------------------- Inbound, outbound */}
        <section
          id="calling"
          aria-labelledby="calling-title"
          className="scroll-mt-20 border-y border-[#E6DFD1] bg-[#FFFDF8]/70 py-20 lg:py-28"
        >
          <Container>
            <Reveal>
              <div className="max-w-2xl">
                <SectionLabel index="04">Inbound, outbound and campaigns</SectionLabel>
                <SectionTitle id="calling-title">Answer every call. Follow up on every lead.</SectionTitle>
              </div>
            </Reveal>

            <div className="mt-16 grid gap-px overflow-hidden rounded-[22px] border border-[#E6DFD1] bg-[#E6DFD1] md:grid-cols-2">
              <div className="bg-[#FFFDF8] p-7 sm:p-10">
                <p className="text-[12px] text-[#6E6556]">Outbound</p>
                <h3 className="mt-2 font-display text-3xl text-[#17150F]">Campaigns with a cadence</h3>
                <p className="mt-4 text-[14px] leading-relaxed text-[#6E6556]">
                  Pick an agent and a list of leads. The queue dials one lead at a time, pauses outside the
                  calling window and picks up again when it reopens. Unanswered leads are retried after a delay
                  you set, up to the attempt limit you choose.
                </p>
              </div>
              <div className="bg-[#FFFDF8] p-7 sm:p-10">
                <p className="text-[12px] text-[#6E6556]">Inbound</p>
                <h3 className="mt-2 font-display text-3xl text-[#17150F]">An agent on your line</h3>
                <p className="mt-4 text-[14px] leading-relaxed text-[#6E6556]">
                  Inbound agents greet callers with their own welcome message and answer from the knowledge base
                  you give them. Every call is transcribed and recorded, just like an outbound one.
                </p>
              </div>
            </div>

            <figure className="mt-10" aria-labelledby="cadence-caption">
              <ol className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-0">
                {[
                  { k: 'Attempt 1', v: 'Inside the calling window' },
                  { k: 'No answer', v: 'Wait for the retry delay' },
                  { k: 'Attempt 2', v: 'Up to the attempt limit' },
                  { k: 'Outcome', v: 'Saved to the lead' },
                ].map((s, i, arr) => (
                  <li key={s.k} className="flex flex-1 items-center gap-3 sm:gap-0">
                    <div className="flex-1 rounded-2xl border border-[#E6DFD1] bg-[#FAF7F0] px-4 py-3">
                      <p className="text-[13px] font-medium text-[#17150F]">{s.k}</p>
                      <p className="text-[12px] text-[#6E6556]">{s.v}</p>
                    </div>
                    {i < arr.length - 1 && (
                      <span className="hidden h-px w-6 shrink-0 bg-[#D6CCB9] sm:block" aria-hidden="true" />
                    )}
                  </li>
                ))}
              </ol>
              <figcaption id="cadence-caption" className="mt-3 text-[12px] text-[#A3998A]">
                Campaign defaults are a 60 minute retry delay and 2 attempts per lead. Both are set per campaign.
              </figcaption>
            </figure>
          </Container>
        </section>

        {/* --------------------------------------------------- Compliance */}
        <section id="compliance" aria-labelledby="compliance-title" className="scroll-mt-20 py-20 lg:py-28">
          <Container>
            <div className="grid gap-14 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <SectionLabel index="05">Telecom compliance</SectionLabel>
                <SectionTitle id="compliance-title">Checked before the phone rings.</SectionTitle>
                <p className="mt-6 text-[15px] leading-relaxed text-[#6E6556]">
                  Rules are enforced on the server in India Standard Time. People in a workspace can tune
                  their policy, but they cannot dial around the platform window.
                </p>
                <ol className="mt-10 divide-y divide-[#E6DFD1] border-y border-[#E6DFD1]">
                  {[
                    ['Number', 'Normalised to +91 and must be a valid Indian mobile number.'],
                    [
                      'Suppression list',
                      'Opt-outs, DND registry entries, keypress stops, legal and admin requests block the number.',
                    ],
                    ['Consent', 'Recorded with its source and scope. Promotional calls need consent granted.'],
                    ['Calling window', 'Each category has its own hours, inside 09:00 to 21:00 IST.'],
                    ['Holidays and Sundays', 'National holidays, and Sundays for promotional calls, are restricted by default.'],
                    ['DLT', 'Promotional calls are blocked until the workspace is DLT registered.'],
                  ].map(([k, v]) => (
                    <li key={k} className="grid gap-1 py-4 sm:grid-cols-[150px_1fr] sm:gap-6">
                      <span className="text-[13px] font-medium text-[#17150F]">{k}</span>
                      <span className="text-[13px] leading-relaxed text-[#6E6556]">{v}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="lg:col-span-7 lg:pt-14">
                <CallingWindowExplorer />
                <p className="mt-5 text-[12px] leading-relaxed text-[#A3998A]">
                  Workspaces can also switch on an AI disclosure and a call recording notice. These controls
                  are automated safeguards, not legal certification: confirm your DLT headers and consent
                  records with your own counsel.
                </p>
              </div>
            </div>
          </Container>
        </section>

        {/* --------------------------------------------------- Workspaces */}
        <section
          id="workspaces"
          aria-labelledby="workspaces-title"
          className="scroll-mt-20 border-y border-[#E6DFD1] bg-[#EDE6D8]/55 py-20 lg:py-28"
        >
          <Container>
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <SectionLabel index="06">Workspaces and roles</SectionLabel>
                <SectionTitle id="workspaces-title">One workspace per organisation. Five clear roles.</SectionTitle>
              </div>
              <p className="text-[15px] leading-relaxed text-[#6E6556] lg:col-span-4 lg:col-start-9">
                Agents, leads, calls, recordings and invoices belong to one organisation and are never shared
                across workspaces. Invite teammates by email and give each the role that fits.
              </p>
            </div>

            <Reveal delayMs={120} className="mt-14">
              <RoleMatrix />
              <p className="mt-4 text-[12px] text-[#6E6556]">
                Owners and admins manage members. Owners, admins and anyone with audit access can review the audit
                log.
              </p>
            </Reveal>
          </Container>
        </section>

        <MissedCallGame />

        {/* ------------------------------------------------------ Pricing */}
        <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20 pb-20 lg:pb-28">
          <Container>
            <Reveal>
              <div className="max-w-2xl">
                <SectionLabel index="07">Pricing</SectionLabel>
                <SectionTitle id="pricing-title">Two plans. Both billed by the minute, in rupees.</SectionTitle>
              </div>
            </Reveal>

            <Reveal delayMs={120}>
              <div className="mt-14 grid gap-5 lg:grid-cols-2">
                {/* Starter */}
                <article className="flex flex-col rounded-[28px] border border-[#E6DFD1] bg-[#FFFDF8] p-7 transition-[transform,box-shadow] duration-300 ease-calm motion-safe:hover:-translate-y-1 hover:shadow-elevated sm:p-10">
                  <h3 className="text-[13px] font-medium text-[#6E6556]">Starter</h3>
                  <p className="mt-3 font-display text-[56px] leading-none text-[#17150F] tabular-nums">
                    ₹{STARTER_RATE_INR}
                    <span className="ml-2 text-[18px] text-[#6E6556]">per minute</span>
                  </p>
                  <p className="mt-4 text-[14px] leading-relaxed text-[#6E6556]">
                    Every started minute of a connected call is billed, and a connected call is always at least
                    one minute.
                  </p>
                  <div className="mt-6 rounded-2xl bg-[#FAF7F0] p-4 text-[13px]">
                    <p className="font-medium text-[#17150F]">Worked example</p>
                    <p className="mt-1 text-[#6E6556]">
                      A 61 second call is billed as {Math.max(1, Math.ceil(61 / 60))} minutes, so{' '}
                      {Math.max(1, Math.ceil(61 / 60))} × ₹{STARTER_RATE_INR} = ₹
                      {Math.max(1, Math.ceil(61 / 60)) * STARTER_RATE_INR}. GST is itemised on your invoice
                      (CGST 9% and SGST 9%).
                    </p>
                  </div>
                  <PlanFeatures />
                  <LinkButton href="/register" size="lg" className="mt-8 w-full">
                    Start on Starter
                  </LinkButton>
                </article>

                {/* Enterprise */}
                <article className="flex flex-col rounded-[28px] border border-[#17150F] bg-[#FFFDF8] p-7 transition-[transform,box-shadow] duration-300 ease-calm motion-safe:hover:-translate-y-1 hover:shadow-elevated sm:p-10">
                  <h3 className="text-[13px] font-medium text-[#6E6556]">Enterprise</h3>
                  <p className="mt-3 font-display text-[44px] leading-none text-[#17150F] sm:text-[56px]">
                    Pay as you go
                  </p>
                  <p className="mt-4 text-[14px] leading-relaxed text-[#6E6556]">
                    Usage is billed per minute as it happens, at a rate agreed for your workspace. Your rate,
                    usage per call and invoices are all in the billing section once you sign in.
                  </p>
                  <div className="mt-6 rounded-2xl bg-[#FAF7F0] p-4 text-[13px]">
                    <p className="font-medium text-[#17150F]">Same billing rules</p>
                    <p className="mt-1 text-[#6E6556]">
                      Started minutes round up, blocked numbers are never dialled so never billed, and GST is
                      itemised on invoices.
                    </p>
                  </div>
                  <PlanFeatures />
                  <LinkButton href="/register" size="lg" className="mt-8 w-full">
                    Set up Enterprise
                  </LinkButton>
                </article>
              </div>
            </Reveal>
          </Container>
        </section>

        {/* ---------------------------------------------------- Final CTA */}
        <section aria-labelledby="cta-title" className="pb-20 lg:pb-28">
          <Container>
            <div className="relative overflow-hidden rounded-[28px] border border-[#E6DFD1]">
              <ArchitecturalScene uid="cta-scene" className="absolute inset-0 h-full w-full" />
              <div className="relative flex min-h-[420px] items-center p-5 sm:p-10 lg:p-16">
                <div className="ic-float max-w-xl rounded-[22px] p-7 sm:p-10">
                  <h2 id="cta-title" className="font-display text-[34px] leading-[1.08] text-[#17150F] sm:text-[44px]">
                    Set up your first agent this afternoon.
                  </h2>
                  <p className="mt-4 text-[15px] leading-relaxed text-[#6E6556]">
                    Create a workspace, build an agent and place a test call to your own phone before a single
                    customer hears it.
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <LinkButton href="/register" size="lg">
                      Create workspace
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </LinkButton>
                    <LinkButton href="/login" size="lg" variant="outline">
                      Sign in
                    </LinkButton>
                  </div>
                </div>
              </div>
            </div>
          </Container>
        </section>
      </main>

      {/* ------------------------------------------------------- Footer */}
      <footer className="border-t border-[#E6DFD1] bg-[#F1ECE1]">
        <Container className="grid gap-10 py-14 md:grid-cols-12">
          <div className="md:col-span-5">
            <IndiaCallingLogo size="sm" />
            <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-[#6E6556]">
              AI voice agents for inbound and outbound calling, built for Indian businesses and Indian telecom
              rules.
            </p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 md:col-span-6 md:col-start-7">
            <div>
              <p className="text-[12px] font-medium text-[#17150F]">Product</p>
              <ul className="mt-3 space-y-2 text-[13px]">
                {[...NAV, { href: '#workspaces', label: 'Workspaces' }].map((l) => (
                  <li key={l.href}>
                    <a href={l.href} className="text-[#6E6556] hover:text-[#17150F]">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[12px] font-medium text-[#17150F]">Account</p>
              <ul className="mt-3 space-y-2 text-[13px]">
                <li>
                  <Link href="/login" className="text-[#6E6556] hover:text-[#17150F]">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="text-[#6E6556] hover:text-[#17150F]">
                    Create workspace
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
        </Container>
        <div className="border-t border-[#E6DFD1]">
          <Container className="flex flex-col gap-2 py-6 text-[12px] text-[#A3998A] sm:flex-row sm:items-center sm:justify-between">
            <p>© {year} IndiaCalling.ai</p>
            <p>Compliance controls are software safeguards, not legal advice.</p>
          </Container>
        </div>
      </footer>
    </div>
  );
}
