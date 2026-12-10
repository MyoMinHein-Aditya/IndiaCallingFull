import React from 'react';
import type { Industry, IndustryId } from '../content/industries';
import { BuildingScene } from './scenes/BuildingScene';
import { ClassroomScene } from './scenes/ClassroomScene';
import { SceneBackdrop } from './scenes/SceneBackdrop';
import { GROUND, INK } from './scenes/geometry';

const SCENES: Record<IndustryId, React.ReactNode> = {
  realEstate: <BuildingScene names={['Lobby', 'Floor 1', 'Floor 2', 'Penthouse']} roof="tree" />,
  education: <ClassroomScene />,
  healthcare: <BuildingScene names={['Reception', 'Consultation', 'Lab', 'Ward']} roof="cross" />,
  finance: <BuildingScene names={['Front desk', 'Loans', 'Insurance', 'Support']} roof="pediment" />,
  retail: <BuildingScene names={['Shop', 'Orders', 'Delivery', 'Support']} roof="awning" />,
};

/** One house on the street: the drawing, its sample activity in front, and the text below. */
export function IndustryFacade({ industry }: { industry: Industry }) {
  return (
    <article className="w-[82vw] max-w-[440px] shrink-0 snap-center lg:w-[min(440px,60svh)]">
      <div className="relative overflow-hidden rounded-t-[28px] border-b-4 border-sandstone">
        <svg viewBox="0 0 560 400" className="block h-auto w-full" role="img" aria-label={`Drawing for ${industry.name}`}>
          <SceneBackdrop />
          {SCENES[industry.id]}
          <path d={`M0 ${GROUND} H560`} stroke={INK} strokeWidth="1.2" />
        </svg>
        <ul className="ic-street-front absolute inset-x-9 bottom-1.5 flex flex-wrap justify-between gap-1" aria-label="Sample activity">
          {industry.activity.map((text) => (
            <li key={text} className="rounded-full bg-ivory-paper px-2.5 py-0.5 text-[11px] text-ink sm:text-[12px]">
              {text}
            </li>
          ))}
        </ul>
      </div>
      <h3 className="mt-5 font-poster text-[24px] font-semibold [font-stretch:115%]">{industry.name}</h3>
      <p className="mt-2 text-[14px] leading-relaxed text-stone-300">{industry.summary}</p>
      <ul className="mt-3 space-y-1.5 text-[13px] text-ivory-deep lg:[@media(max-height:700px)]:hidden">
        {industry.points.map((point) => (
          <li key={point} className="flex gap-2.5">
            <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-logo-saffron" aria-hidden="true" />
            {point}
          </li>
        ))}
      </ul>
    </article>
  );
}
