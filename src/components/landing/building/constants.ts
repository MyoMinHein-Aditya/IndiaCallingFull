/**
 * Every dimension and material colour of the calling house, in metres.
 * The 3D scene and the SVG elevation both read from here.
 * Axes: x to the right, y up, z towards the street.
 */

export const COLORS = {
  saffron: '#FF6A00',
  green: '#00C853',
  ink: '#0C0D11',
  stone: '#C9A47A',
  stoneLight: '#E4CFA9',
  stoneDeep: '#8F6B48',
  plaster: '#EFE9DC',
  glass: '#46506B',
  lamp: '#FFB45C',
  foliage: '#6F8460',
} as const;

export const PLINTH = { height: 0.9, width: 13.8, backZ: -3.6, frontZ: 4.7 } as const;
export const STEPS = { count: 4, width: 4, tread: 0.38 } as const;

export const GROUND_STOREY_HEIGHT = 3.6;
export const UPPER_STOREY_HEIGHT = 3;

/** Width and front face of the three tiers: base, middle (set back) and crown. */
export const TIERS = {
  base: { width: 12, frontZ: 3 },
  middle: { width: 11.2, frontZ: 2.7 },
  crown: { width: 10.2, frontZ: 2.35 },
} as const;
export const BACK_Z = -3;

export const BAY_COUNT = 5;
/** The centre bay: the entrance below, the sliding screen above. */
export const FEATURE_BAY = 2;
/** Outer bays of the upper floors carry jaali screens. */
export const JAALI_BAYS: readonly number[] = [0, 4];

export const OPENING_WIDTH_RATIO = 0.6;
export const UPPER_OPENING = { sill: 0.55, height: 1.85 } as const;
/** Height at which the ground floor arches start to curve. */
export const ARCH_SPRING = 2;

export const WALL_THICKNESS = 0.45;
export const ROOM_DEPTH = 1.4;

export const CHAJJA = { thickness: 0.16, projection: 0.6, entranceProjection: 1.35, overhang: 0.35 } as const;

export const COLUMN = { radius: 0.17, capital: 0.52, capitalHeight: 0.2, offsetZ: 1 } as const;

export const PARAPET = { height: 0.55, thickness: 0.18 } as const;

export const CHHATRI = {
  platformWidth: 3.4,
  platformHeight: 0.3,
  columnSpread: 2.4,
  columnHeight: 1.7,
  roofWidth: 3.8,
  roofHeight: 0.16,
  drumRadius: 1.15,
  drumHeight: 0.3,
  domeRadius: 1.1,
  mastHeight: 0.8,
  orbRadius: 0.2,
} as const;
