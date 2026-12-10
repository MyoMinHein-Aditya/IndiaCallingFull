'use client';

import React from 'react';
import { BuildingElevation } from '@/components/landing/building/BuildingElevation';
import { BuildingStage } from '@/components/landing/building/BuildingStage';
import { FLOORS } from '../content/floors';
import { FloorCard } from './FloorCard';
import { FloorDirectory } from './FloorDirectory';
import { TourHero } from './TourHero';
import { useFloorTour } from './useFloorTour';

/**
 * The hero and the six floors. With motion allowed this is one pinned stage that
 * normal page scrolling walks through; otherwise it is a plain vertical list
 * beside a drawing of the building. The layout switch lives in globals.css.
 */
export function BuildingTour() {
  const { enabled, sectionRef, warmRef, duskRef, focusRef, activeIndex, jumpTo } = useFloorTour();

  return (
    <section ref={sectionRef} id="building" aria-labelledby="hero-title" className="ic-tour scroll-mt-16">
      <div className="ic-tour-stage">
        <div className="ic-tour-only pointer-events-none absolute inset-0" aria-hidden="true">
          <div ref={warmRef} className="absolute inset-0 bg-sandstone-light opacity-0" />
          <div ref={duskRef} className="absolute inset-0 bg-dusk opacity-0" />
        </div>

        {enabled && (
          <div className="absolute inset-0">
            <BuildingStage focusRef={focusRef} activeFloorIndex={activeIndex} onSelectFloor={jumpTo} />
          </div>
        )}

        <div className="ic-tour-captions mx-auto w-full max-w-[1240px] px-4 sm:px-8">
          <TourHero active={activeIndex === -1} onFocus={() => activeIndex !== -1 && jumpTo(-1)} />

          <div className="ic-tour-floors">
            <ol aria-label="Floors of the calling house" className="ic-tour-list">
              {FLOORS.map((floor, index) => (
                <FloorCard key={floor.id} floor={floor} number={index + 1} active={index === activeIndex} />
              ))}
            </ol>
            <div className="ic-tour-static">
              <BuildingElevation className="mx-auto h-auto w-full max-w-[360px] lg:sticky lg:top-24" />
            </div>
          </div>
        </div>

        <FloorDirectory activeIndex={activeIndex} onSelect={jumpTo} />
      </div>
    </section>
  );
}
