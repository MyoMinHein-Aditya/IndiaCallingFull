/** What the sun, sky and windows look like through the calling day. */
import { CALLING_WINDOW } from '../content/siteFacts';

interface Daylight {
  hour: number;
  sunColor: string;
  sunIntensity: number;
  /** Sun height above the horizon, radians. */
  sunElevation: number;
  skyColor: string;
  groundColor: string;
  skyIntensity: number;
  /** 0 = windows dark, 1 = every lamp on. */
  windowGlow: number;
}

const KEYFRAMES: readonly Daylight[] = [
  { hour: 9, sunColor: '#FFE2B8', sunIntensity: 2.3, sunElevation: 0.6, skyColor: '#FFF6E8', groundColor: '#B89B77', skyIntensity: 1.5, windowGlow: 0 },
  { hour: 13, sunColor: '#FFF7EA', sunIntensity: 2.5, sunElevation: 1.05, skyColor: '#F4F6FF', groundColor: '#B89B77', skyIntensity: 1.5, windowGlow: 0 },
  { hour: 18, sunColor: '#FF9A4D', sunIntensity: 2.1, sunElevation: 0.32, skyColor: '#C9B4D6', groundColor: '#8C6A55', skyIntensity: 1.3, windowGlow: 0.4 },
  { hour: 21, sunColor: '#FF9E6B', sunIntensity: 0.9, sunElevation: 0.3, skyColor: '#9A8CB4', groundColor: '#6E4C40', skyIntensity: 1.3, windowGlow: 1 },
];

export interface DaylightBlend {
  from: Daylight;
  to: Daylight;
  t: number;
}

/** The two keyframes around an hour and how far the hour sits between them. */
export function daylightAt(hour: number): DaylightBlend {
  const nextIndex = KEYFRAMES.findIndex((frame) => frame.hour >= hour);
  const upper = nextIndex === -1 ? KEYFRAMES.length - 1 : nextIndex;
  const from = KEYFRAMES[Math.max(upper - 1, 0)];
  const to = KEYFRAMES[upper];
  const span = to.hour - from.hour;
  const t = span === 0 ? 0 : Math.min(Math.max((hour - from.hour) / span, 0), 1);
  return { from, to, t };
}

type NumericKey = 'sunIntensity' | 'sunElevation' | 'skyIntensity' | 'windowGlow';

export function blendValue({ from, to, t }: DaylightBlend, key: NumericKey): number {
  return from[key] + (to[key] - from[key]) * t;
}

/** 0 at the start of the calling window, 1 at its end. Drives the sun from east to west. */
export function dayProgress(hour: number): number {
  const { startHour, endHour } = CALLING_WINDOW;
  return Math.min(Math.max((hour - startHour) / (endHour - startHour), 0), 1);
}
