import React from 'react';
import { INK } from './geometry';

const LAMPS = [150, 280, 410];
const DESKS = [110, 220, 330, 420];
const lampShade = (x: number) => `M${x - 14} 124 A14 14 0 0 1 ${x + 14} 124 Z`;

/** A lit classroom seen through the school wall. */
export function ClassroomScene() {
  return (
    <>
      <rect x="70" y="90" width="420" height="230" fill="#EBDDC5" />
      <rect x="70" y="320" width="420" height="20" fill="#E3D8C5" />
      <rect x="150" y="140" width="170" height="80" fill="#3A342C" />
      <rect x="350" y="130" width="110" height="100" fill="#FFF1DC" />
      <rect x="350" y="130" width="110" height="100" fill="url(#street-glow)" />
      {LAMPS.map((x) => (
        <g key={x}>
          <circle cx={x} cy="128" r="40" fill="url(#street-glow)" />
          <path d={lampShade(x)} fill="#FF6A00" stroke={INK} />
          <line x1={x} x2={x} y1="90" y2="110" stroke={INK} />
        </g>
      ))}
      <g fill="none" stroke={INK} strokeWidth="1">
        <rect x="70" y="90" width="420" height="230" />
        <rect x="150" y="140" width="170" height="80" />
        <path d="M168 164 H250 M168 180 H228 M168 196 H270" strokeOpacity="0.6" strokeDasharray="3 3" />
        <line x1="150" x2="320" y1="224" y2="224" />
        <rect x="350" y="130" width="110" height="100" />
        <path d="M405 130 V230 M350 180 H460 M344 234 H466" />
        {DESKS.map((x) => (
          <g key={x}>
            <rect x={x} y="290" width="62" height="8" rx="2" fill="#D9C4A0" />
            <path d={`M${x + 6} 298 V320 M${x + 56} 298 V320`} />
            <rect x={x + 18} y="304" width="26" height="6" rx="2" strokeOpacity="0.6" />
          </g>
        ))}
      </g>
    </>
  );
}
