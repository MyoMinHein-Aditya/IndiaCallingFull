import React from 'react';
import { BuildingElevation } from '@/components/landing/building/BuildingElevation';
import { Container } from './Container';
import { LinkButton } from './LinkButton';
import { SectionTitle } from './SectionTitle';
import { FLOORS } from './content/floors';

export function CallToAction() {
  return (
    <section aria-labelledby="cta-title" className="bg-sandstone-light">
      <Container className="grid items-end gap-10 pt-16 md:grid-cols-12">
        <div className="self-center md:col-span-7 md:pb-16">
          <SectionTitle id="cta-title">Set up your first agent.</SectionTitle>
          <p className="mt-4 text-[16px] text-stone-700">Create a workspace and place a test call.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/register" size="lg">
              Create workspace
            </LinkButton>
            <LinkButton href="/login" size="lg" variant="outline">
              Sign in
            </LinkButton>
          </div>
        </div>
        <BuildingElevation
          activeFloorIndex={FLOORS.length - 1}
          className="mx-auto h-auto w-full max-w-[320px] md:col-span-4 md:col-start-9"
        />
      </Container>
    </section>
  );
}
