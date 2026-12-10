import React from 'react';
import type { Metadata } from 'next';
import { AlwaysOnStage } from '@/components/landing/AlwaysOnStage';
import { CallToAction } from '@/components/landing/CallToAction';
import { MissedCallGame } from '@/components/landing/MissedCallGame';
import { Pricing } from '@/components/landing/Pricing';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { SiteHeader, type NavLink } from '@/components/landing/SiteHeader';
import { IndustryStreet } from '@/components/landing/street/IndustryStreet';
import { BuildingTour } from '@/components/landing/tour/BuildingTour';

export const metadata: Metadata = {
  title: 'IndiaCalling.ai — AI voice agents for Indian businesses',
  description: 'Outbound AI voice calling in Indian languages, with calling-window checks and billing in INR.',
};

const NAV: NavLink[] = [
  { href: '#building', label: 'Building' },
  { href: '#industries', label: 'Industries' },
  { href: '#pricing', label: 'Pricing' },
];

export default function HomePage() {
  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-[#EFE9DC] text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-[10px] focus:bg-[#0C0D11] focus:px-4 focus:py-2 focus:text-sm focus:text-[#FFFDF8]"
      >
        Skip to content
      </a>

      <SiteHeader links={NAV} />

      <main id="main">
        <BuildingTour />
        <IndustryStreet />
        <AlwaysOnStage />
        <MissedCallGame />
        <Pricing />
        <CallToAction />
      </main>

      <SiteFooter />
    </div>
  );
}
