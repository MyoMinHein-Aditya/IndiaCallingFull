import React from 'react';

/** The original calling assistant character. Its animations are the .ic-* classes in globals.css. */
export function Mascot() {
  return (
    <svg viewBox="0 0 240 300" className="h-auto w-[210px] sm:w-[240px] overflow-visible" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ms-white" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E6DFD1" />
        </linearGradient>
        <filter id="ms-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse cx="120" cy="292" rx="52" ry="6" fill="#000" opacity="0.35" />
      <g className="ic-mascot-float">
        {/* antenna */}
        <line x1="120" y1="30" x2="120" y2="54" stroke="#CFC4B0" strokeWidth="4" strokeLinecap="round" />
        <circle className="ic-orb-glow" cx="120" cy="22" r="9" fill="#FF6A00" />
        <circle cx="120" cy="22" r="9" fill="#FF6A00" filter="url(#ms-glow)" />
        <circle cx="117" cy="19" r="2.5" fill="#FFD2A8" />

        {/* body */}
        <rect x="72" y="158" width="96" height="104" rx="40" fill="url(#ms-white)" stroke="#CFC4B0" />
        <circle cx="120" cy="208" r="9" fill="#1B1814" />
        <circle cx="120" cy="208" r="4" fill="#FF6A00" filter="url(#ms-glow)" />

        {/* left arm and laptop */}
        <path d="M80 190 Q56 196 52 224" stroke="#CFC4B0" strokeWidth="21" strokeLinecap="round" fill="none" />
        <path d="M80 190 Q56 196 52 224" stroke="#F4EFE5" strokeWidth="18" strokeLinecap="round" fill="none" />
        <rect x="22" y="206" width="44" height="28" rx="5" fill="#2A2621" />
        <rect x="27" y="211" width="34" height="18" rx="3" fill="#14120F" />
        <g fill="#FF8A3D">
          <rect x="33" y="220" width="3" height="5" rx="1.5" />
          <rect x="39" y="216" width="3" height="9" rx="1.5" />
          <rect x="45" y="218" width="3" height="7" rx="1.5" />
          <rect x="51" y="221" width="3" height="4" rx="1.5" />
        </g>
        <rect x="16" y="234" width="56" height="6" rx="3" fill="#3A342C" />

        {/* raised arm, pointing up */}
        <g className="ic-arm-up">
          <path d="M162 190 Q206 190 222 158" stroke="#CFC4B0" strokeWidth="21" strokeLinecap="round" fill="none" />
          <path d="M162 190 Q206 190 222 158" stroke="#F4EFE5" strokeWidth="18" strokeLinecap="round" fill="none" />
          <rect x="218" y="126" width="8" height="34" rx="4" fill="#F4EFE5" stroke="#CFC4B0" />
          <circle cx="222" cy="160" r="11" fill="#F4EFE5" stroke="#CFC4B0" />
        </g>

        {/* headphones: band, cups, mic */}
        <path d="M46 108 C40 28 200 28 194 108" stroke="#2A2621" strokeWidth="7" fill="none" strokeLinecap="round" />
        {/* head */}
        <rect x="44" y="52" width="152" height="112" rx="46" fill="url(#ms-white)" stroke="#CFC4B0" />
        <ellipse cx="82" cy="68" rx="22" ry="7" fill="#fff" opacity="0.75" transform="rotate(-18 82 68)" />
        <rect x="26" y="92" width="26" height="48" rx="13" fill="#2A2621" />
        <rect x="188" y="92" width="26" height="48" rx="13" fill="#2A2621" />
        <circle cx="39" cy="116" r="5" fill="#FF6A00" />
        <circle cx="201" cy="116" r="5" fill="#FF6A00" />
        <path d="M38 138 C38 176 66 176 90 170" stroke="#2A2621" strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="93" cy="170" r="6" fill="#2A2621" />

        {/* visor face */}
        <rect x="62" y="72" width="116" height="76" rx="32" fill="#1B1814" />
        <path d="M78 82 Q120 74 162 82" stroke="#fff" strokeOpacity="0.08" strokeWidth="5" strokeLinecap="round" fill="none" />
        <g className="ic-eyes" filter="url(#ms-glow)" stroke="#FF8A3D" strokeWidth="6" strokeLinecap="round" fill="none">
          <path d="M86 108 q10 -14 20 0" />
          <path d="M134 108 q10 -14 20 0" />
        </g>
        <path d="M104 124 Q120 140 136 124" stroke="#FF8A3D" strokeWidth="6" strokeLinecap="round" fill="none" filter="url(#ms-glow)" />
        <circle cx="76" cy="126" r="5" fill="#FF6A00" opacity="0.35" />
        <circle cx="164" cy="126" r="5" fill="#FF6A00" opacity="0.35" />
      </g>
    </svg>
  );
}
