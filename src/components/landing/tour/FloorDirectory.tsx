import React from 'react';
import { clsx } from 'clsx';
import { FLOORS } from '../content/floors';

/** Lift buttons: jump to a floor. Only shown while the pinned tour is running. */
export function FloorDirectory({ activeIndex, onSelect }: { activeIndex: number; onSelect: (index: number) => void }) {
  return (
    <nav
      aria-label="Floors"
      className={clsx(
        'ic-tour-only absolute inset-x-0 top-2 lg:inset-x-auto lg:right-6 lg:top-1/2 lg:-translate-y-1/2',
        // On small screens the row would sit across the roof while the hero is showing.
        activeIndex === -1 && 'max-lg:invisible'
      )}
    >
      <ol className="mx-auto flex w-fit gap-1 rounded-2xl bg-ivory-paper/90 p-1 lg:flex-col-reverse">
        {FLOORS.map((floor, index) => (
          <li key={floor.id}>
            <button
              type="button"
              onClick={() => onSelect(index)}
              aria-current={index === activeIndex ? 'step' : undefined}
              className={clsx(
                'flex h-11 min-w-11 items-center justify-center gap-3 rounded-xl text-[13px] transition-colors lg:w-full lg:justify-start lg:px-3',
                index === activeIndex ? 'bg-ink text-ivory-paper' : 'text-stone-600 hover:bg-ivory-deep hover:text-ink'
              )}
            >
              <span className="tabular-nums">{index + 1}</span>
              <span className="sr-only lg:not-sr-only">{floor.name}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
