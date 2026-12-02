import React from 'react';

/**
 * Original architectural scenes for the Industries section (viewBox 560 x 400).
 * Everything is driven by one CSS variable, --p (0..1), set by IndustryTabs:
 *  - buildings: floors separate vertically with a stagger, dashed guides appear between them
 *  - non-real-estate scenes: lit fills are revealed by a left-to-right wipe with a saffron scan line
 * Ink hairlines on warm paper; saffron only for light.
 */

const INK = '#3E3830';
const GROUND = 340;
const FH = 46;
const GAP = 22;
const X0 = 100;
const X1 = 340;

const local = (s: number, w = 0.5) => `clamp(0, (var(--p) - ${s}) / ${w}, 1)`;

export type Chip = { text: string; left: number; top: number; at: number };
export type SceneDef = { art: React.ReactNode; chips: Chip[] };

function Paper() {
  return (
    <>
      <rect width="560" height="400" fill="#F4EEE3" />
      <pattern id="is-grid" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M20 0 H0 V20" fill="none" stroke="#E3D8C5" strokeWidth="0.6" />
      </pattern>
      <rect width="560" height="400" fill="url(#is-grid)" />
      <defs>
        <clipPath id="is-wipe">
          <rect x="0" y="-300" width="560" height="1000" style={{ transform: 'scaleX(var(--p))', transformOrigin: '0 0' }} />
        </clipPath>
        <linearGradient id="is-lit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE9CC" />
          <stop offset="1" stopColor="#FFC98F" />
        </linearGradient>
        <radialGradient id="is-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FF8A3D" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FF8A3D" stopOpacity="0" />
        </radialGradient>
      </defs>
    </>
  );
}

function Scan() {
  return (
    <line
      x1="0"
      x2="0"
      y1="40"
      y2="360"
      stroke="#FF6A00"
      strokeWidth="1.5"
      style={{
        transform: 'translateX(calc(var(--p) * 560px))',
        opacity: 'clamp(0, min(var(--p) * 20, (1 - var(--p)) * 20), 1)',
      }}
    />
  );
}

/* ------------------------------ buildings ------------------------------ */

type Roof = 'tree' | 'cross' | 'pediment' | 'awning';

function RoofArt({ kind }: { kind: Roof }) {
  const base = GROUND - 4 * FH; // top of the top floor
  const s = 0.4;
  return (
    <g style={{ transform: `translateY(calc(${local(s)} * ${-GAP * 4}px))` }}>
      <rect x={X0 - 6} y={base - 8} width={X1 - X0 + 12} height="8" fill="#FFFDF8" stroke={INK} />
      {kind === 'tree' && (
        <>
          <g stroke={INK} strokeWidth="1">
            <line x1="112" x2="112" y1={base - 8} y2={base - 26} />
            <line x1="124" x2="124" y1={base - 8} y2={base - 26} />
            <line x1="106" x2="190" y1={base - 26} y2={base - 26} />
            <line x1="148" x2="148" y1={base - 8} y2={base - 26} />
            <line x1="172" x2="172" y1={base - 8} y2={base - 26} />
            <line x1="190" x2="190" y1={base - 8} y2={base - 26} />
          </g>
          <line x1="270" x2="270" y1={base - 8} y2={base - 36} stroke={INK} strokeWidth="1.5" />
          <circle cx="270" cy={base - 52} r="17" fill="#FFE2BE" stroke={INK} />
          <circle cx="256" cy={base - 42} r="12" fill="#FFD3A0" stroke={INK} />
          <circle cx="285" cy={base - 42} r="12" fill="#FFD3A0" stroke={INK} />
        </>
      )}
      {kind === 'cross' && (
        <>
          <rect x="196" y={base - 54} width="48" height="46" rx="6" fill="#FFFDF8" stroke={INK} />
          <rect x="216" y={base - 48} width="8" height="34" fill="#E65C00" />
          <rect x="203" y={base - 35} width="34" height="8" fill="#E65C00" />
        </>
      )}
      {kind === 'pediment' && (
        <>
          <polygon points={`${X0},${base - 8} ${(X0 + X1) / 2},${base - 46} ${X1},${base - 8}`} fill="#FFFDF8" stroke={INK} />
          <line x1="220" x2="220" y1={base - 46} y2={base - 64} stroke={INK} />
          <polygon points={`220,${base - 64} 246,${base - 58} 220,${base - 52}`} fill="#FF6A00" />
        </>
      )}
      {kind === 'awning' && (
        <>
          <rect x="130" y={base - 44} width="160" height="30" rx="4" fill="#FFFDF8" stroke={INK} />
          <rect x="140" y={base - 36} width="140" height="14" rx="3" fill="#FF6A00" opacity="0.9" />
          <line x1="150" x2="150" y1={base - 14} y2={base - 8} stroke={INK} />
          <line x1="270" x2="270" y1={base - 14} y2={base - 8} stroke={INK} />
        </>
      )}
    </g>
  );
}

function FloorArt({ i, name, wipe }: { i: number; name: string; wipe: boolean }) {
  const y0 = GROUND - (i + 1) * FH;
  const yb = y0 + FH - 8;
  const l = local(0.1 * i);
  return (
    <g style={{ transform: `translateY(calc(${l} * ${-GAP * i}px))` }}>
      {i > 0 &&
        [X0, X1].map((x) => (
          <line
            key={x}
            x1={x}
            x2={x}
            y1={y0 + FH}
            y2={y0 + FH + GAP}
            stroke="#E65C00"
            strokeWidth="1"
            strokeDasharray="3 4"
            style={{ opacity: l }}
          />
        ))}
      {/* lit interior */}
      <g clipPath={wipe ? 'url(#is-wipe)' : undefined}>
        <rect x={X0 + 2} y={y0 + 2} width={X1 - X0 - 4} height={FH - 10} fill="url(#is-lit)" opacity="0.8" />
        <circle cx={X0 + 60 + (i % 2) * 60} cy={y0 + 14} r="22" fill="url(#is-glow)" />
        <rect x={X0 + 24 + ((i * 37) % 70)} y={yb - 12} width="44" height="12" rx="2" fill="#D9C4A0" />
        <rect x={X0 + 130 - ((i * 23) % 40)} y={yb - 16} width="30" height="16" rx="2" fill="#CDB892" />
      </g>
      {/* ink line work */}
      <g fill="none" stroke={INK} strokeWidth="1">
        <rect x={X0 - 4} y={yb} width={X1 - X0 + 8} height="8" fill="#FFFDF8" />
        <line x1={X0} x2={X0} y1={y0} y2={yb} />
        <line x1={(X0 + X1) / 2} x2={(X0 + X1) / 2} y1={y0} y2={yb} />
        <line x1={X1} x2={X1} y1={y0} y2={yb} />
        {[0.25, 0.75].map((f) => (
          <line key={f} x1={X0 + (X1 - X0) * f} x2={X0 + (X1 - X0) * f} y1={y0 + 4} y2={yb} strokeOpacity="0.5" />
        ))}
        <polyline points={`272,${yb} 288,${y0 + 6} 304,${yb} 320,${y0 + 6}`} strokeOpacity="0.8" />
        {/* dimension line and tick */}
        <line x1="78" x2="78" y1={y0} y2={y0 + FH} strokeOpacity="0.6" />
        <line x1="74" x2="82" y1={y0 + FH} y2={y0 + FH} strokeOpacity="0.6" />
      </g>
      <text x={X0 + 6} y={y0 + 11} fontSize="8" fill={INK} opacity="0.75" style={{ fontFamily: 'var(--font-inter), sans-serif' }}>
        {name}
      </text>
    </g>
  );
}

function Building({ names, roof, wipe }: { names: string[]; roof: Roof; wipe: boolean }) {
  return (
    <>
      <Paper />
      <line x1="40" x2="520" y1={GROUND} y2={GROUND} stroke={INK} strokeWidth="1.2" />
      <RoofArt kind={roof} />
      {[3, 2, 1, 0].map((i) => (
        <FloorArt key={i} i={i} name={names[i]} wipe={wipe} />
      ))}
      {wipe && <Scan />}
    </>
  );
}

function buildingChips(texts: string[]): Chip[] {
  // expanded floor centres (viewBox y): 313, 245, 177, 109
  const cy = [313, 245, 177, 109];
  return texts.map((text, i) => ({ text, left: 64, top: (cy[i] / 400) * 100 - 3, at: 0.1 * i + 0.18 }));
}

/* ------------------------------ classroom ------------------------------ */

function Classroom() {
  const lines = { fill: 'none', stroke: INK, strokeWidth: 1 } as const;
  return (
    <>
      <Paper />
      {/* rendered fills, revealed by the wipe */}
      <g clipPath="url(#is-wipe)">
        <rect x="70" y="90" width="420" height="230" fill="#EBDDC5" />
        <rect x="70" y="320" width="420" height="34" fill="#E3D8C5" />
        <rect x="150" y="140" width="170" height="80" fill="#3A342C" />
        <rect x="350" y="130" width="110" height="100" fill="#FFF1DC" />
        <rect x="350" y="130" width="110" height="100" fill="url(#is-glow)" />
        {[150, 280, 410].map((x) => (
          <g key={x}>
            <circle cx={x} cy="128" r="40" fill="url(#is-glow)" />
            <path d={`M${x - 14} 124 A14 14 0 0 1 ${x + 14} 124 Z`} fill="#FF6A00" />
          </g>
        ))}
        {[110, 220, 330, 420].map((x) => (
          <rect key={x} x={x} y="290" width="62" height="8" rx="2" fill="#D9C4A0" />
        ))}
      </g>
      {/* ink line work */}
      <g {...lines}>
        <rect x="70" y="90" width="420" height="230" />
        <line x1="70" x2="490" y1="320" y2="320" />
        <path d="M70 354 H490" strokeOpacity="0.5" />
        <rect x="150" y="140" width="170" height="80" />
        <path d="M168 164 H250 M168 180 H228 M168 196 H270" strokeOpacity="0.6" strokeDasharray="3 3" />
        <line x1="150" x2="320" y1="224" y2="224" />
        <rect x="350" y="130" width="110" height="100" />
        <path d="M405 130 V230 M350 180 H460" />
        <path d="M344 234 H466" />
        {[150, 280, 410].map((x) => (
          <g key={x}>
            <line x1={x} x2={x} y1="90" y2="110" />
            <path d={`M${x - 14} 124 A14 14 0 0 1 ${x + 14} 124 Z`} />
          </g>
        ))}
        {[110, 220, 330, 420].map((x) => (
          <g key={x}>
            <rect x={x} y="290" width="62" height="8" rx="2" />
            <line x1={x + 6} x2={x + 6} y1="298" y2="320" />
            <line x1={x + 56} x2={x + 56} y1="298" y2="320" />
            <rect x={x + 18} y="304" width="26" height="6" rx="2" strokeOpacity="0.6" />
          </g>
        ))}
        {/* annotation */}
        <path d="M70 76 H490 M70 72 V80 M490 72 V80" strokeOpacity="0.6" />
        <path d="M150 232 L130 262" strokeDasharray="3 3" strokeOpacity="0.7" />
      </g>
      <Scan />
    </>
  );
}

export const SCENES: Record<string, SceneDef> = {
  'real-estate': {
    art: <Building names={['Lobby', 'Floor 1', 'Floor 2', 'Penthouse']} roof="tree" wipe={false} />,
    chips: buildingChips(['Enquiry answered', 'Budget noted', 'Visit booked', 'Follow-up set']),
  },
  education: {
    art: <Classroom />,
    chips: [
      { text: 'Admissions enquiry', left: 6, top: 8, at: 0.2 },
      { text: 'Counselling visit booked', left: 52, top: 82, at: 0.7 },
    ],
  },
  healthcare: {
    art: <Building names={['Reception', 'Consultation', 'Lab', 'Ward']} roof="cross" wipe />,
    chips: buildingChips(['Slot confirmed', 'Question answered', 'Reminder sent', 'Handover ready']),
  },
  finance: {
    art: <Building names={['Front desk', 'Loans', 'Insurance', 'Support']} roof="pediment" wipe />,
    chips: buildingChips(['Eligibility asked', 'Callback booked', 'Consent recorded', 'Handover ready']),
  },
  retail: {
    art: <Building names={['Shop', 'Orders', 'Delivery', 'Support']} roof="awning" wipe />,
    chips: buildingChips(['Offer shared', 'Order status given', 'Delivery update', 'Return logged']),
  },
};
