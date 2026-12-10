import { FLOORS } from '../content/floors';
import { COLORS } from './constants';
import { blendValue, daylightAt } from './daylight';
import { ElevationBase } from './elevation/ElevationBase';
import { ElevationRoof } from './elevation/ElevationRoof';
import { ElevationStorey } from './elevation/ElevationStorey';
import { BUILDING_HEIGHT, STOREYS } from './facadeLayout';

const HALF_WIDTH = 10.5;
const SKY_MARGIN = 0.6;
const GROUND_MARGIN = 0.5;

/** Architectural front elevation of the calling house. Decorative, safe in server components. */
export function BuildingElevation({ activeFloorIndex = -1, className }: { activeFloorIndex?: number; className?: string }) {
  const activeFloor = FLOORS[activeFloorIndex];
  const glow = activeFloor ? blendValue(daylightAt(activeFloor.hour), 'windowGlow') : 0;
  const top = BUILDING_HEIGHT + SKY_MARGIN;

  return (
    <svg
      viewBox={`${-HALF_WIDTH} ${-top} ${HALF_WIDTH * 2} ${top + GROUND_MARGIN}`}
      preserveAspectRatio="xMidYMax meet"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Flip the y axis so the drawing uses the same coordinates as the 3D model. */}
      <g transform="scale(1,-1)" stroke={COLORS.stoneDeep} strokeWidth={0.03} strokeLinejoin="round">
        <ElevationBase />
        {STOREYS.map((storey) => (
          <ElevationStorey key={storey.index} storey={storey} glow={glow} isActive={storey.index === activeFloorIndex} />
        ))}
        <ElevationRoof />
      </g>
    </svg>
  );
}
