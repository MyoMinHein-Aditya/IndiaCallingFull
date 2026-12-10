import React from 'react';
import { INK, WALL_LEFT, WALL_RIGHT } from './geometry';

export type Roof = 'tree' | 'cross' | 'pediment' | 'awning';

const MIDDLE = (WALL_LEFT + WALL_RIGHT) / 2;

/** Each shape is drawn above the roof slab, whose top is at `top`. */
function Tree({ top }: { top: number }) {
  return (
    <>
      <g stroke={INK} strokeWidth="1">
        <line x1="166" x2="250" y1={top - 18} y2={top - 18} />
        {[172, 190, 208, 226, 244].map((x) => (
          <line key={x} x1={x} x2={x} y1={top} y2={top - 18} />
        ))}
      </g>
      <line x1="330" x2="330" y1={top} y2={top - 28} stroke={INK} strokeWidth="1.5" />
      <circle cx="330" cy={top - 44} r="17" fill="#FFE2BE" stroke={INK} />
      <circle cx="316" cy={top - 34} r="12" fill="#FFD3A0" stroke={INK} />
      <circle cx="345" cy={top - 34} r="12" fill="#FFD3A0" stroke={INK} />
    </>
  );
}

function Cross({ top }: { top: number }) {
  return (
    <>
      <rect x={MIDDLE - 24} y={top - 46} width="48" height="46" rx="6" fill="#FFFDF8" stroke={INK} />
      <rect x={MIDDLE - 4} y={top - 40} width="8" height="34" fill="#E65C00" />
      <rect x={MIDDLE - 17} y={top - 27} width="34" height="8" fill="#E65C00" />
    </>
  );
}

function Pediment({ top }: { top: number }) {
  return (
    <>
      <polygon points={`${WALL_LEFT},${top} ${MIDDLE},${top - 38} ${WALL_RIGHT},${top}`} fill="#FFFDF8" stroke={INK} />
      <line x1={MIDDLE} x2={MIDDLE} y1={top - 38} y2={top - 56} stroke={INK} />
      <polygon points={`${MIDDLE},${top - 56} ${MIDDLE + 26},${top - 50} ${MIDDLE},${top - 44}`} fill="#FF6A00" />
    </>
  );
}

function Awning({ top }: { top: number }) {
  return (
    <>
      <rect x={MIDDLE - 80} y={top - 36} width="160" height="30" rx="4" fill="#FFFDF8" stroke={INK} />
      <rect x={MIDDLE - 70} y={top - 28} width="140" height="14" rx="3" fill="#FF6A00" opacity="0.9" />
      <path d={`M${MIDDLE - 60} ${top - 6} V${top} M${MIDDLE + 60} ${top - 6} V${top}`} stroke={INK} />
    </>
  );
}

const ROOFS = { tree: Tree, cross: Cross, pediment: Pediment, awning: Awning };

export function RoofArt({ kind, base }: { kind: Roof; base: number }) {
  const Shape = ROOFS[kind];
  return (
    <g>
      <rect x={WALL_LEFT - 6} y={base - 8} width={WALL_RIGHT - WALL_LEFT + 12} height="8" fill="#FFFDF8" stroke={INK} />
      <Shape top={base - 8} />
    </g>
  );
}
