import React from 'react';
import { RoofArt, type Roof } from './RoofArt';
import { FLOOR_HEIGHT, GROUND, INK, WALL_LEFT, WALL_RIGHT } from './geometry';

function FloorArt({ level, name }: { level: number; name: string }) {
  const top = GROUND - (level + 1) * FLOOR_HEIGHT;
  const slab = top + FLOOR_HEIGHT - 8;
  const width = WALL_RIGHT - WALL_LEFT;
  return (
    <g>
      {/* lit interior */}
      <rect x={WALL_LEFT + 2} y={top + 2} width={width - 4} height={FLOOR_HEIGHT - 10} fill="url(#street-lit)" opacity="0.8" />
      <circle cx={WALL_LEFT + 60 + (level % 2) * 60} cy={top + 14} r="22" fill="url(#street-glow)" />
      <rect x={WALL_LEFT + 24 + ((level * 37) % 70)} y={slab - 12} width="44" height="12" rx="2" fill="#D9C4A0" />
      <rect x={WALL_LEFT + 130 - ((level * 23) % 40)} y={slab - 16} width="30" height="16" rx="2" fill="#CDB892" />
      {/* ink line work */}
      <g fill="none" stroke={INK} strokeWidth="1">
        <rect x={WALL_LEFT - 4} y={slab} width={width + 8} height="8" fill="#FFFDF8" />
        {[0, 0.5, 1].map((at) => (
          <line key={at} x1={WALL_LEFT + width * at} x2={WALL_LEFT + width * at} y1={top} y2={slab} />
        ))}
        {[0.25, 0.75].map((at) => (
          <line key={at} x1={WALL_LEFT + width * at} x2={WALL_LEFT + width * at} y1={top + 4} y2={slab} strokeOpacity="0.5" />
        ))}
      </g>
      <text x={WALL_LEFT + 6} y={top + 11} fontSize="9" fill={INK} opacity="0.75">
        {name}
      </text>
    </g>
  );
}

/** A four-storey facade with a roof that hints at the trade inside. */
export function BuildingScene({ names, roof }: { names: readonly string[]; roof: Roof }) {
  return (
    <>
      <RoofArt kind={roof} base={GROUND - names.length * FLOOR_HEIGHT} />
      {names.map((name, level) => (
        <FloorArt key={name} level={level} name={name} />
      ))}
    </>
  );
}
