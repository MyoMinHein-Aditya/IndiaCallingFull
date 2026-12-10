import { FLOORS } from '../content/floors';
import {
  ARCH_SPRING,
  BACK_Z,
  BAY_COUNT,
  CHAJJA,
  CHHATRI,
  GROUND_STOREY_HEIGHT,
  OPENING_WIDTH_RATIO,
  PLINTH,
  TIERS,
  UPPER_OPENING,
  UPPER_STOREY_HEIGHT,
} from './constants';

/** Measurements of one storey, derived from the constants. */
export interface Storey {
  index: number;
  isGround: boolean;
  baseY: number;
  height: number;
  /** Height of the wall below the chajja ledge. */
  wallHeight: number;
  width: number;
  frontZ: number;
  bayWidth: number;
  openingWidth: number;
  /** Bottom of the openings, measured from the storey base. */
  sill: number;
  /** Height of the rectangular part of the openings (below the arch on the ground floor). */
  openingHeight: number;
}

function tierFor(index: number) {
  if (index === FLOORS.length - 1) return TIERS.crown;
  return index < FLOORS.length / 2 ? TIERS.base : TIERS.middle;
}

function buildStorey(index: number): Storey {
  const isGround = index === 0;
  const height = isGround ? GROUND_STOREY_HEIGHT : UPPER_STOREY_HEIGHT;
  const baseY = PLINTH.height + (isGround ? 0 : GROUND_STOREY_HEIGHT + (index - 1) * UPPER_STOREY_HEIGHT);
  const { width, frontZ } = tierFor(index);
  const bayWidth = width / BAY_COUNT;

  return {
    index,
    isGround,
    baseY,
    height,
    wallHeight: height - CHAJJA.thickness,
    width,
    frontZ,
    bayWidth,
    openingWidth: bayWidth * OPENING_WIDTH_RATIO,
    // A ground opening cannot touch the wall edge, or the wall shape fails to triangulate.
    sill: isGround ? 0.04 : UPPER_OPENING.sill,
    openingHeight: isGround ? ARCH_SPRING : UPPER_OPENING.height,
  };
}

export const STOREYS: readonly Storey[] = FLOORS.map((_, index) => buildStorey(index));

export const BAYS: readonly number[] = Array.from({ length: BAY_COUNT }, (_, bay) => bay);

export function bayCenterX(storey: Storey, bay: number): number {
  return (bay - (BAY_COUNT - 1) / 2) * storey.bayWidth;
}

/** The x positions of the piers: both ends and every boundary between bays. */
export function pierXs(storey: Storey): number[] {
  return Array.from({ length: BAY_COUNT + 1 }, (_, edge) => (edge - BAY_COUNT / 2) * storey.bayWidth);
}

export const TOP_STOREY = STOREYS[STOREYS.length - 1];
export const ROOF_Y = TOP_STOREY.baseY + TOP_STOREY.height;

export const CHHATRI_Z = TOP_STOREY.frontZ - CHHATRI.platformWidth / 2 - 0.3;

function stackChhatri() {
  const columnBase = ROOF_Y + CHHATRI.platformHeight;
  const roof = columnBase + CHHATRI.columnHeight;
  const drum = roof + CHHATRI.roofHeight;
  const dome = drum + CHHATRI.drumHeight;
  const mast = dome + CHHATRI.domeRadius;
  const orb = mast + CHHATRI.mastHeight;
  return { columnBase, roof, drum, dome, mast, orb };
}

/** Heights of the rooftop pavilion parts, stacked from the roof up. */
export const CHHATRI_LEVELS = stackChhatri();

export const BUILDING_HEIGHT = CHHATRI_LEVELS.orb + CHHATRI.orbRadius;
