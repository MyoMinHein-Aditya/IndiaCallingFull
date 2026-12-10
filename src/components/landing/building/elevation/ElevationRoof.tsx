import { CHHATRI, COLORS, PARAPET } from '../constants';
import { CHHATRI_LEVELS, pierXs, ROOF_Y, TOP_STOREY } from '../facadeLayout';
import { Block } from './Block';

const COLUMN_XS = [-CHHATRI.columnSpread / 2, CHHATRI.columnSpread / 2];

/** Parapet and the rooftop chhatri with its antenna. */
export function ElevationRoof() {
  const { columnBase, roof, drum, dome, mast, orb } = CHHATRI_LEVELS;
  const radius = CHHATRI.domeRadius;

  return (
    <g>
      <Block y={ROOF_Y} width={TOP_STOREY.width} height={PARAPET.height} fill={COLORS.stone} />
      <Block y={ROOF_Y + PARAPET.height} width={TOP_STOREY.width + 0.16} height={0.1} fill={COLORS.stoneLight} />
      {pierXs(TOP_STOREY).map((x) => (
        <Block key={x} x={x} y={ROOF_Y} width={0.3} height={PARAPET.height + 0.3} fill={COLORS.stoneLight} />
      ))}

      <Block y={ROOF_Y} width={CHHATRI.platformWidth} height={CHHATRI.platformHeight} fill={COLORS.stoneLight} />
      {COLUMN_XS.map((x) => (
        <Block key={x} x={x} y={columnBase} width={0.24} height={CHHATRI.columnHeight} fill={COLORS.plaster} />
      ))}
      <Block y={roof} width={CHHATRI.roofWidth} height={CHHATRI.roofHeight} fill={COLORS.stoneLight} />
      <Block y={drum} width={CHHATRI.drumRadius * 2} height={CHHATRI.drumHeight} fill={COLORS.stone} />
      <path d={`M ${-radius} ${dome} A ${radius} ${radius} 0 0 0 ${radius} ${dome} Z`} fill={COLORS.stoneLight} />
      <line x1={0} x2={0} y1={mast} y2={orb} strokeWidth={0.08} stroke={COLORS.ink} />
      <circle cx={0} cy={orb} r={CHHATRI.orbRadius} fill={COLORS.saffron} stroke="none" />
    </g>
  );
}
