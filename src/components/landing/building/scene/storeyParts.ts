/** Where the repeated parts of one storey go. Pure data, no rendering. */
import { BACK_Z, CHAJJA, FEATURE_BAY, JAALI_BAYS, ROOM_DEPTH, WALL_THICKNESS } from '../constants';
import { BAYS, bayCenterX, pierXs, type Storey } from '../facadeLayout';
import type { Placement } from './Instances';

/** Gap that keeps surfaces from sharing a plane and flickering. */
const GAP = 0.04;

const SIDE_WINDOW = { width: 0.9, height: 1.5, sill: 0.7, frame: 0.12, depth: 0.28, spacing: 1.3 } as const;

export function roomSize(storey: Storey) {
  return { width: storey.openingWidth + 0.35, height: storey.wallHeight - GAP, depth: ROOM_DEPTH };
}

/** The solid volume behind the front wall, leaving a room open behind the centre bay. */
export function bodyBlocks(storey: Storey): Placement[] {
  const { baseY, wallHeight, width, frontZ } = storey;
  const y = baseY + wallHeight / 2;
  const wallBack = frontZ - WALL_THICKNESS - GAP;
  const roomBack = wallBack - ROOM_DEPTH;
  const sideWidth = (width - roomSize(storey).width) / 2;

  return [
    { position: [0, y, (BACK_Z + roomBack - GAP) / 2], scale: [width, wallHeight, roomBack - GAP - BACK_Z] },
    ...[-1, 1].map<Placement>((side) => ({
      position: [(side * (width - sideWidth)) / 2, y, (roomBack - GAP + wallBack) / 2],
      scale: [sideWidth, wallHeight, wallBack - roomBack + GAP],
    })),
  ];
}

/** The chajja ledge over the storey, and the brackets that carry it. */
export function ledges(storey: Storey): Placement[] {
  const projection = storey.isGround ? CHAJJA.entranceProjection : CHAJJA.projection;
  const front = storey.frontZ + projection;
  const back = BACK_Z - CHAJJA.overhang;
  const wallTop = storey.baseY + storey.wallHeight;

  const slab: Placement = {
    position: [0, wallTop + CHAJJA.thickness / 2, (front + back) / 2],
    scale: [storey.width + CHAJJA.overhang * 2, CHAJJA.thickness, front - back],
  };
  const brackets = pierXs(storey).map<Placement>((x) => ({
    position: [x, wallTop - 0.13, storey.frontZ + 0.18],
    scale: [0.14, 0.26, 0.36],
  }));
  return [slab, ...brackets];
}

/** Glass behind each side opening, split into brighter and dimmer rooms. */
export function panes(storey: Storey): { lit: Placement[]; dim: Placement[] } {
  const lit: Placement[] = [];
  const dim: Placement[] = [];
  const height = storey.openingHeight + (storey.isGround ? storey.openingWidth / 2 : 0);

  for (const bay of BAYS) {
    if (bay === FEATURE_BAY) continue;
    const pane: Placement = {
      position: [bayCenterX(storey, bay), storey.baseY + storey.sill + height / 2, storey.frontZ - WALL_THICKNESS - GAP / 2],
      scale: [storey.openingWidth + 0.1, height + 0.1, 1],
    };
    // An irregular pattern, so the evening facade does not light up as a grid.
    ((storey.index * 3 + bay) % 4 === 0 ? dim : lit).push(pane);
  }
  return { lit, dim };
}

/** Window sills, and mullions on the unscreened windows. */
export function windowTrim(storey: Storey): { sills: Placement[]; mullions: Placement[] } {
  if (storey.isGround) return { sills: [], mullions: [] };
  const { baseY, sill, openingHeight, openingWidth, frontZ } = storey;
  const middleY = baseY + sill + openingHeight / 2;
  const mullionZ = frontZ - WALL_THICKNESS + 0.05;

  const sills = BAYS.map<Placement>((bay) => ({
    position: [bayCenterX(storey, bay), baseY + sill - 0.06, frontZ + 0.06],
    scale: [openingWidth + 0.26, 0.12, 0.22],
  }));
  const mullions = BAYS.filter((bay) => bay !== FEATURE_BAY && !JAALI_BAYS.includes(bay)).flatMap<Placement>((bay) => [
    { position: [bayCenterX(storey, bay), middleY, mullionZ], scale: [0.07, openingHeight, 0.07] },
    { position: [bayCenterX(storey, bay), baseY + sill + openingHeight * 0.68, mullionZ], scale: [openingWidth, 0.07, 0.07] },
  ]);
  return { sills, mullions };
}

export function jaaliScreens(storey: Storey): Placement[] {
  if (storey.isGround) return [];
  const leafWidth = storey.openingWidth / 2;
  const y = storey.baseY + storey.sill + storey.openingHeight / 2;

  return JAALI_BAYS.flatMap((bay) =>
    [-1, 1].map<Placement>((side) => ({
      position: [bayCenterX(storey, bay) + (side * leafWidth) / 2, y, storey.frontZ - 0.16],
      scale: [leafWidth, storey.openingHeight, 1],
    })),
  );
}

/** Windows on the two gable ends: a proud stone surround around each pane. */
export function sideWindows(storey: Storey): { frames: Placement[]; glass: Placement[] } {
  const frames: Placement[] = [];
  const glass: Placement[] = [];
  const { width, height, sill, frame, depth, spacing } = SIDE_WINDOW;
  const y = storey.baseY + sill + height / 2;
  const middleZ = (BACK_Z + storey.frontZ) / 2;

  for (const side of [-1, 1]) {
    const x = (side * storey.width) / 2;
    for (const z of [middleZ - spacing, middleZ + spacing]) {
      glass.push({ position: [x + side * 0.01, y, z], scale: [width, height, 1], rotationY: (side * Math.PI) / 2 });
      for (const edge of [-1, 1]) {
        frames.push({ position: [x, y + (edge * (height + frame)) / 2, z], scale: [depth, frame, width + frame * 2] });
        frames.push({ position: [x, y, z + (edge * (width + frame)) / 2], scale: [depth, height, frame] });
      }
    }
  }
  return { frames, glass };
}
