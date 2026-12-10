'use client';

import React from 'react';
import { Container } from '../Container';
import { SectionTitle } from '../SectionTitle';
import { INDUSTRIES } from '../content/industries';
import { IndustryFacade } from './IndustryFacade';
import { SceneDefs } from './scenes/SceneBackdrop';
import { useStreetScroll } from './useStreetScroll';

/** Five industries as houses along an evening street. */
export function IndustryStreet() {
  const { sectionRef, viewportRef, trackRef } = useStreetScroll();

  return (
    <section ref={sectionRef} id="industries" aria-labelledby="industries-title" className="ic-street scroll-mt-16 bg-dusk text-ivory">
      <div className="ic-street-stage py-14">
        <SceneDefs />
        <Container>
          <SectionTitle id="industries-title">Built for how you call.</SectionTitle>
        </Container>
        <div ref={viewportRef} tabIndex={0} role="region" aria-label="Industries street" className="ic-street-viewport no-scrollbar mt-8">
          <div
            ref={trackRef}
            className="flex w-max items-start gap-5 px-5 sm:px-8 lg:gap-10 xl:px-[max(2rem,calc((100vw-1240px)/2+2rem))]"
          >
            {INDUSTRIES.map((industry) => (
              <IndustryFacade key={industry.id} industry={industry} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
