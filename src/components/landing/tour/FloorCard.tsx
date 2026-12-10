import React from 'react';
import { Clock } from 'lucide-react';
import type { Floor } from '../content/floors';
import { FloorScreen } from './screens/FloorScreen';

const formatHour = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`;

export function FloorCard({ floor, number, active }: { floor: Floor; number: number; active: boolean }) {
  return (
    <li data-active={active} className="ic-tour-caption w-full max-w-[28rem]">
      <article className="ic-tour-card rounded-2xl border border-stone-200 bg-ivory-paper p-4 text-ink sm:p-6">
        <div className="flex items-center justify-between gap-3 text-[13px] text-stone-500">
          <p>
            Floor {number}, {floor.name}
          </p>
          <p className="flex items-center gap-1.5 tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {formatHour(floor.hour)}
          </p>
        </div>
        <h2 className="mt-1.5 font-poster text-[21px] font-semibold leading-tight [font-stretch:115%] sm:text-[28px]">
          {floor.headline}
        </h2>
        <ul className="mt-2 space-y-1 text-[13px] leading-snug text-stone-600 sm:mt-3 sm:text-[14px]">
          {floor.points.map((point) => (
            <li key={point} className="flex gap-2.5">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
        <FloorScreen id={floor.id} />
      </article>
    </li>
  );
}
