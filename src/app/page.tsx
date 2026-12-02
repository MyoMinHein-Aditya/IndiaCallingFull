import React from 'react';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { SiteHeader, type NavLink } from '@/components/landing/SiteHeader';
import { LinkButton } from '@/components/landing/LinkButton';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { IndustryTabs } from '@/components/landing/IndustryTabs';
import { CardGallery } from '@/components/landing/CardGallery';
import { ArchitecturalScene } from '@/components/landing/ArchitecturalScene';
import { LandingStyles } from '@/components/landing/LandingStyles';
import { AlwaysOnStage } from '@/components/landing/AlwaysOnStage';
import { MissedCallGame } from '@/components/landing/MissedCallGame';
import { Reveal } from '@/components/ui/Reveal';
import { SUPPORTED_LANGUAGES, SUPPORTED_LLM_PROVIDERS } from '@/lib/services/providerCatalog';
import { APPROVED_VOICE_LIST } from '@/lib/services/voiceRegistry';

/** Starter plan price, rupees per billable minute. Change this one line to reprice the page. */
const STARTER_RATE_INR = 6;

export const metadata: Metadata = {
  title: 'IndiaCalling.ai — AI voice agents for Indian businesses',
  description: 'Inbound and outbound AI voice calling in Indian languages, with calling-window checks and billing in INR.',
};

/* Facts taken from the codebase */
const INDIC_COUNT = SUPPORTED_LANGUAGES.filter((l) => l.region === 'India').length;
const DEFAULT_MODEL =
  SUPPORTED_LLM_PROVIDERS[0]?.models.find((m) => m.recommended)?.name ?? SUPPORTED_LLM_PROVIDERS[0]?.models[0]?.name ?? '';
const VOICE = APPROVED_VOICE_LIST[0]?.name ?? 'Zara';

/** 61 seconds, billed per started minute with a one minute minimum (billingService). */
const EXAMPLE_MINUTES = Math.max(1, Math.ceil(61 / 60));

const NAV: NavLink[] = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#industries', label: 'Industries' },
  { href: '#pricing', label: 'Pricing' },
];

const PLAN_FEATURES = ['Agents and campaigns', 'Transcripts and recordings', 'Calling-window checks', 'GST invoices'];

function Container({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1240px] px-5 sm:px-8 ${className}`}>{children}</div>;
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="font-display text-[34px] leading-[1.08] text-[#17150F] sm:text-[44px] lg:text-[52px]">
      {children}
    </h2>
  );
}

function PlanFeatures() {
  return (
    <ul className="mt-6 flex-1 space-y-2.5 text-[14px] text-[#3E3830]">
      {PLAN_FEATURES.map((f) => (
        <li key={f} className="flex gap-2.5">
          <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#E65C00]" aria-hidden="true" />
          {f}
        </li>
      ))}
    </ul>
  );
}

export default function HomePage() {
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
        <CardGallery voice={VOICE} model={DEFAULT_MODEL} />

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-20 py-20 lg:py-28">
          <Container>
            <Reveal>
              <SectionTitle id="how-title">How it works</SectionTitle>
            </Reveal>
            <Reveal delayMs={120}>
              <ol className="mt-12 grid gap-px overflow-hidden rounded-[22px] border border-[#E6DFD1] bg-[#E6DFD1] md:grid-cols-3">
                {[
                  ['Upload leads', 'Import a CSV or add them one by one.'],
                  ['Start a campaign', 'Your agent calls inside the calling window.'],
                  ['See outcomes', 'Transcripts, recordings and appointments land on each lead.'],
                ].map(([t, b], i) => (
                  <li
                    key={t}
                    className="group bg-[#FAF7F0] p-7 transition-colors duration-300 ease-calm hover:bg-[#FFFDF8] sm:p-9"
                  >
                    <span className="font-display text-5xl leading-none text-[#D6CCB9] transition-colors duration-300 ease-calm group-hover:text-[#E65C00] tabular-nums">
                      {i + 1}
                    </span>
                    <h3 className="mt-8 text-[17px] font-semibold">{t}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[#6E6556]">{b}</p>
                  </li>
                ))}
              </ol>
            </Reveal>
          </Container>
        </section>

        {/* Industries */}
        <section id="industries" aria-labelledby="industries-title" className="scroll-mt-20 pb-20 lg:pb-28">
          <Container>
            <Reveal>
              <SectionTitle id="industries-title">Built for how you call.</SectionTitle>
            </Reveal>
          </Container>
          <div className="mt-8">
            <IndustryTabs />
          </div>
          <Container>
            <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ['Calling window', '09:00 to 21:00 IST'],
                ['Languages', `${INDIC_COUNT} Indian`],
                ['Every call', 'Transcript and recording'],
                ['After the call', 'Follow-ups and appointments'],
              ].map(([k, v]) => (
                <li key={k} className="rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] p-4 transition-transform duration-300 ic-spring motion-safe:hover:-translate-y-0.5">
                  <p className="text-[12px] text-[#6E6556]">{k}</p>
                  <p className="mt-1 text-[14px] font-medium text-[#17150F]">{v}</p>
                </li>
              ))}
            </ul>
          </Container>
        </section>

        <AlwaysOnStage indicCount={INDIC_COUNT} />

        <MissedCallGame />

        {/* Pricing */}
        <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20 pb-20 lg:pb-28">
          <Container>
            <Reveal>
              <SectionTitle id="pricing-title">Two plans. Billed by the minute.</SectionTitle>
            </Reveal>

            <Reveal delayMs={120}>
              <div className="mt-12 grid gap-5 lg:grid-cols-2">
                <article className="flex flex-col rounded-[28px] border border-[#E6DFD1] bg-[#FFFDF8] p-7 transition-[transform,box-shadow] duration-300 ease-calm motion-safe:hover:-translate-y-1 hover:shadow-elevated sm:p-10">
                  <h3 className="text-[13px] font-medium text-[#6E6556]">Starter</h3>
                  <p className="mt-3 font-display text-[56px] leading-none tabular-nums">
                    ₹{STARTER_RATE_INR}
                    <span className="ml-2 text-[18px] text-[#6E6556]">per minute</span>
                  </p>
                  <p className="mt-4 text-[14px] text-[#6E6556]">
                    A 61 second call bills as {EXAMPLE_MINUTES} minutes: {EXAMPLE_MINUTES} × ₹{STARTER_RATE_INR} = ₹
                    {EXAMPLE_MINUTES * STARTER_RATE_INR}.
                  </p>
                  <PlanFeatures />
                  <LinkButton href="/register" size="lg" className="mt-8 w-full">
                    Start on Starter
                  </LinkButton>
                </article>

                <article className="flex flex-col rounded-[28px] border border-[#17150F] bg-[#FFFDF8] p-7 transition-[transform,box-shadow] duration-300 ease-calm motion-safe:hover:-translate-y-1 hover:shadow-elevated sm:p-10">
                  <h3 className="text-[13px] font-medium text-[#6E6556]">Enterprise</h3>
                  <p className="mt-3 font-display text-[44px] leading-none sm:text-[56px]">Pay as you go</p>
                  <p className="mt-4 text-[14px] text-[#6E6556]">Billed per minute, at a rate agreed for your workspace.</p>
                  <PlanFeatures />
                  <LinkButton href="/register" size="lg" className="mt-8 w-full">
                    Set up Enterprise
                  </LinkButton>
                </article>
              </div>
            </Reveal>
          </Container>
        </section>

        {/* Final CTA */}
        <section aria-labelledby="cta-title" className="pb-20 lg:pb-28">
          <Container>
            <div className="relative overflow-hidden rounded-[28px] border border-[#E6DFD1]">
              <ArchitecturalScene uid="cta-scene" className="absolute inset-0 h-full w-full" />
              <div className="relative flex min-h-[380px] items-center p-5 sm:p-10 lg:p-16">
                <div className="ic-float max-w-xl rounded-[22px] p-7 sm:p-10">
                  <h2 id="cta-title" className="font-display text-[34px] leading-[1.08] sm:text-[44px]">
                    Set up your first agent.
                  </h2>
                  <p className="mt-4 text-[15px] text-[#6E6556]">Create a workspace and place a test call.</p>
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

      <SiteFooter />
    </div>
  );
}
