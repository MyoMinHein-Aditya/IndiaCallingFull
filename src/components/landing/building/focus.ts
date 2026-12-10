/** Helpers for the scroll position: -1 is the whole building, 0..n-1 a floor (fractional between). */
import { FLOORS } from '../content/floors';

export const HERO_FOCUS = -1;
const LAST_FOCUS = FLOORS.length - 1;

export function clampFocus(focus: number): number {
  return Math.min(Math.max(focus, HERO_FOCUS), LAST_FOCUS);
}

/** Time of day for a scroll position. The hero view shares the first floor's morning. */
export function hourAtFocus(focus: number): number {
  const floorFocus = Math.max(clampFocus(focus), 0);
  const lower = Math.floor(floorFocus);
  const upper = Math.ceil(floorFocus);
  return FLOORS[lower].hour + (FLOORS[upper].hour - FLOORS[lower].hour) * (floorFocus - lower);
}

/** How far a floor's screen is open: 1 when focused, 0 once the focus is most of a floor away. */
export function opennessAt(focus: number, floorIndex: number): number {
  const linear = Math.min(Math.max((0.85 - Math.abs(focus - floorIndex)) / 0.6, 0), 1);
  return linear * linear * (3 - 2 * linear);
}
