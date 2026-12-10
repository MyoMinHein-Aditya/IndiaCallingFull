import { COLORS, PLINTH, STEPS } from '../constants';
import { Block } from './Block';

const TREE_XS = [-8.8, 8.8];

/** Ground line, trees, plinth and entrance steps. */
export function ElevationBase() {
  const riser = PLINTH.height / STEPS.count;

  return (
    <g>
      {TREE_XS.map((x) => (
        <g key={x}>
          <Block x={x} y={0} width={0.22} height={1.8} fill={COLORS.stoneDeep} />
          <circle cx={x} cy={2.9} r={1.35} fill={COLORS.foliage} />
          <circle cx={x + 0.45} cy={2.4} r={0.8} fill={COLORS.foliage} stroke="none" />
        </g>
      ))}
      <line x1={-10.2} x2={10.2} y1={0} y2={0} strokeWidth={0.06} />
      <Block y={0} width={PLINTH.width} height={PLINTH.height} fill={COLORS.stoneDeep} />
      <Block y={PLINTH.height - 0.14} width={PLINTH.width + 0.2} height={0.14} fill={COLORS.stoneLight} />
      {Array.from({ length: STEPS.count }, (_, step) => (
        <Block
          key={step}
          y={step * riser}
          width={STEPS.width + (STEPS.count - 1 - step) * STEPS.tread}
          height={riser}
          fill={COLORS.stoneLight}
        />
      ))}
    </g>
  );
}
