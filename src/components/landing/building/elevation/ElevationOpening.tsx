import { COLORS } from '../constants';
import type { Storey } from '../facadeLayout';
import { Block } from './Block';
import { ElevationJaali } from './ElevationJaali';

interface ElevationOpeningProps {
  storey: Storey;
  x: number;
  glow: number;
  isFeature: boolean;
  hasJaali: boolean;
  isOpen: boolean;
}

/** One window or arch: the deep opening, its glass or screen, and the reveal shadow. */
export function ElevationOpening({ storey, x, glow, isFeature, hasJaali, isOpen }: ElevationOpeningProps) {
  const { openingWidth, openingHeight, isGround } = storey;
  const bottom = storey.baseY + storey.sill;
  const top = bottom + openingHeight;
  const half = openingWidth / 2;
  const outline = isGround
    ? `M ${x - half} ${bottom} V ${top} A ${half} ${half} 0 0 0 ${x + half} ${top} V ${bottom} Z`
    : `M ${x - half} ${bottom} H ${x + half} V ${top} H ${x - half} Z`;
  // An open screen leaves only a narrow strip of each leaf showing at the jambs.
  const leafWidth = isOpen ? half * 0.18 : half;
  const isPlainWindow = !hasJaali && !isFeature;

  return (
    <g>
      <path d={outline} fill={isOpen ? COLORS.lamp : COLORS.glass} />
      {!isOpen && glow > 0 && <path d={outline} fill={COLORS.lamp} opacity={glow * 0.85} stroke="none" />}

      {isOpen && (
        <g>
          <Block x={x} y={bottom + 0.55} width={0.44} height={0.3} fill={COLORS.stoneDeep} />
          <Block x={x} y={bottom} width={openingWidth * 0.62} height={0.55} fill={COLORS.stoneDeep} />
          <circle cx={x} cy={bottom + 1.05} r={0.2} fill={COLORS.stoneDeep} stroke="none" />
        </g>
      )}

      {isPlainWindow ? (
        <path
          d={`M ${x} ${bottom} V ${top} M ${x - half} ${bottom + openingHeight * 0.68} H ${x + half}`}
          stroke={COLORS.stoneLight}
          strokeWidth={0.06}
          fill="none"
        />
      ) : (
        <g>
          <ElevationJaali x={x - half} y={bottom} width={leafWidth} height={openingHeight} />
          <ElevationJaali x={x + half - leafWidth} y={bottom} width={leafWidth} height={openingHeight} />
        </g>
      )}

      <rect x={x - half} y={bottom} width={0.14} height={openingHeight} fill={COLORS.ink} opacity={0.28} stroke="none" />
      <path d={outline} fill="none" strokeWidth={0.06} />
      {!isGround && <Block x={x} y={bottom - 0.12} width={openingWidth + 0.24} height={0.12} fill={COLORS.stoneLight} />}
      {isOpen && <circle cx={x} cy={top + (isGround ? half + 0.2 : 0.22)} r={0.15} fill={COLORS.green} stroke={COLORS.plaster} />}
    </g>
  );
}
