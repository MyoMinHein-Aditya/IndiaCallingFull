import { CHAJJA, COLORS, COLUMN, FEATURE_BAY, JAALI_BAYS } from '../constants';
import { BAYS, bayCenterX, pierXs, type Storey } from '../facadeLayout';
import { Block } from './Block';
import { ElevationOpening } from './ElevationOpening';

interface ElevationStoreyProps {
  storey: Storey;
  glow: number;
  isActive: boolean;
}

export function ElevationStorey({ storey, glow, isActive }: ElevationStoreyProps) {
  const ledgeY = storey.baseY + storey.wallHeight;

  return (
    <g>
      <Block y={storey.baseY} width={storey.width} height={storey.wallHeight} fill={COLORS.stone} />
      {BAYS.map((bay) => (
        <ElevationOpening
          key={bay}
          storey={storey}
          x={bayCenterX(storey, bay)}
          glow={glow}
          isFeature={bay === FEATURE_BAY}
          hasJaali={!storey.isGround && JAALI_BAYS.includes(bay)}
          isOpen={isActive && bay === FEATURE_BAY}
        />
      ))}
      {storey.isGround && <Columns storey={storey} />}

      {/* Brackets, then the shadow of the chajja on the wall, then the ledge itself. */}
      {pierXs(storey).map((x) => (
        <Block key={x} x={x} y={ledgeY - 0.26} width={0.14} height={0.26} fill={COLORS.stoneLight} />
      ))}
      <rect x={-storey.width / 2} y={ledgeY - 0.12} width={storey.width} height={0.12} fill={COLORS.ink} opacity={0.16} stroke="none" />
      <Block y={ledgeY} width={storey.width + CHAJJA.overhang * 2} height={CHAJJA.thickness} fill={COLORS.stoneLight} />
    </g>
  );
}

function Columns({ storey }: { storey: Storey }) {
  const { capital, capitalHeight, radius } = COLUMN;
  const shaftHeight = storey.wallHeight - capitalHeight * 2;

  return (
    <g>
      {pierXs(storey).map((x) => (
        <g key={x}>
          <Block x={x} y={storey.baseY} width={capital} height={capitalHeight} fill={COLORS.plaster} />
          <Block x={x} y={storey.baseY + capitalHeight} width={radius * 2} height={shaftHeight} fill={COLORS.plaster} />
          <Block x={x} y={storey.baseY + storey.wallHeight - capitalHeight} width={capital} height={capitalHeight} fill={COLORS.plaster} />
        </g>
      ))}
    </g>
  );
}
