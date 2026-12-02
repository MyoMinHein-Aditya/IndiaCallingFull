import React from 'react';

/**
 * Abstract built form for the hero: an arcade of three arches in sand and ivory,
 * warm light falling through onto the floor, a low saffron sun in the centre bay.
 * Pure SVG, decorative only. IDs are prefixed to stay unique on the page.
 */
const BAYS = [150, 400, 650];
const FLOOR = 506;
const SPRING = 276;
const R_OUT = 96;
const R_IN = 82;

function outerArch(x: number) {
  return `M ${x - R_OUT} ${FLOOR} V ${SPRING} A ${R_OUT} ${R_OUT} 0 0 1 ${x + R_OUT} ${SPRING} V ${FLOOR} Z`;
}

// The opening is shifted right so the left reveal reads as wall thickness in raking light.
function innerArch(x: number) {
  const cx = x + 8;
  return `M ${cx - R_IN} ${FLOOR} V ${SPRING + 6} A ${R_IN} ${R_IN} 0 0 1 ${cx + R_IN} ${SPRING + 6} V ${FLOOR} Z`;
}

export function ArchitecturalScene({ className = "", uid = "ics" }: { className?: string; uid?: string }) {
  return (
    <svg
      viewBox="0 0 800 700"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}-wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4EEE3" />
          <stop offset="1" stopColor="#E8DFCF" />
        </linearGradient>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFDF8" />
          <stop offset="0.62" stopColor="#FCF3E7" />
          <stop offset="1" stopColor="#F5E4CF" />
        </linearGradient>
        <linearGradient id={`${uid}-reveal`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D5C8B1" />
          <stop offset="1" stopColor="#E2D7C4" />
        </linearGradient>
        <linearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ECE3D3" />
          <stop offset="1" stopColor="#E3D8C5" />
        </linearGradient>
        <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFDF8" stopOpacity="0.95" />
          <stop offset="1" stopColor="#FFFDF8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-column`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FAF6EE" />
          <stop offset="0.55" stopColor="#EEE6D8" />
          <stop offset="1" stopColor="#D9CDB8" />
        </linearGradient>
        <radialGradient id={`${uid}-halo`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FF6A00" stopOpacity="0.18" />
          <stop offset="1" stopColor="#FF6A00" stopOpacity="0" />
        </radialGradient>
        {BAYS.map((x, i) => (
          <clipPath id={`${uid}-open-${i}`} key={x}>
            <path d={innerArch(x)} />
          </clipPath>
        ))}
      </defs>

      {/* Wall and cornice */}
      <rect width="800" height="700" fill={`url(#${uid}-wall)`} />
      <rect y="104" width="800" height="12" fill="#E6DCCB" />
      <line x1="0" x2="800" y1="104" y2="104" stroke="#D6CCB9" strokeWidth="1" />
      <line x1="0" x2="800" y1="124" y2="124" stroke="#DFD5C3" strokeWidth="1" />

      {/* Arcade */}
      {BAYS.map((x, i) => (
        <g key={x}>
          <path d={outerArch(x)} fill={`url(#${uid}-reveal)`} />
          <path d={innerArch(x)} fill={`url(#${uid}-sky)`} />
          <g clipPath={`url(#${uid}-open-${i})`}>
            {/* distant horizon planes */}
            <rect x={x - 120} y="430" width="240" height="90" fill="#F1DFC8" opacity="0.7" />
            <rect x={x - 120} y="452" width="240" height="70" fill="#EAD5BA" opacity="0.45" />
            {i === 1 && (
              <g className="ic-sun">
                <circle cx={x + 8} cy="414" r="60" fill={`url(#${uid}-halo)`} />
                <circle cx={x + 8} cy="414" r="17" fill="#FF6A00" opacity="0.92" />
              </g>
            )}
          </g>
          {/* imposts */}
          <rect x={x - R_OUT - 14} y={SPRING - 8} width="14" height="7" fill="#DED3C0" />
          <rect x={x + R_OUT} y={SPRING - 8} width="14" height="7" fill="#DED3C0" />
        </g>
      ))}

      {/* Floor and plinth */}
      <rect y={FLOOR} width="800" height={700 - FLOOR} fill={`url(#${uid}-floor)`} />
      <rect y={FLOOR - 8} width="800" height="8" fill="#DFD4C1" />
      <line x1="0" x2="800" y1={FLOOR} y2={FLOOR} stroke="#D2C6B1" strokeWidth="1" />

      {/* Light falling through each opening */}
      {BAYS.map((x) => {
        const l = x + 8 - R_IN;
        const r = x + 8 + R_IN;
        return (
          <polygon
            key={`beam-${x}`}
            points={`${l},${FLOOR} ${r},${FLOOR} ${r - 150},700 ${l - 230},700`}
            fill={`url(#${uid}-beam)`}
            opacity="0.85"
          />
        );
      })}

      {/* Foreground column with its shadow */}
      <polygon points="742,700 800,700 800,668 760,700" fill="#D9CDB8" opacity="0.35" />
      <rect x="742" y="0" width="58" height="700" fill={`url(#${uid}-column)`} />
      <line x1="742" x2="742" y1="0" y2="700" stroke="#D6CCB9" strokeWidth="1" />

      {/* Drafting hairlines */}
      <g stroke="#CDBFA6" strokeWidth="0.75" opacity="0.5">
        <line x1="24" x2="24" y1="140" y2="480" strokeDasharray="2 6" />
        <line x1="40" x2="140" y1="616" y2="616" />
        <line x1="40" x2="40" y1="610" y2="622" />
        <line x1="140" x2="140" y1="610" y2="622" />
      </g>
    </svg>
  );
}

export default ArchitecturalScene;
