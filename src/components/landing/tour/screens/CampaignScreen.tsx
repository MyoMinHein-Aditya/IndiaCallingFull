import React from 'react';
import { CALLING_WINDOW } from '../../content/siteFacts';
import { Row, ScreenFrame } from './screenParts';

const clockTime = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
const percentOfDay = (hours: number) => `${(hours / 24) * 100}%`;

export function CampaignScreen() {
  const { startHour, endHour } = CALLING_WINDOW;
  return (
    <ScreenFrame title="Calling window">
      <p className="text-[18px] font-semibold tabular-nums">
        {clockTime(startHour)} to {clockTime(endHour)} IST
      </p>
      <div className="relative mt-1.5 h-2 rounded-full bg-ivory-deep" aria-hidden="true">
        <span
          className="absolute inset-y-0 rounded-full bg-ink"
          style={{ left: percentOfDay(startHour), width: percentOfDay(endHour - startHour) }}
        />
      </div>
      <dl className="mt-1.5">
        <Row label="Suppression list" value="Not listed" />
        <Row label="Consent" value="Not revoked" />
      </dl>
    </ScreenFrame>
  );
}
