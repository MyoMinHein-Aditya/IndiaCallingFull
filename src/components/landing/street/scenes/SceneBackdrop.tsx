import React from 'react';

/** Shared gradients and grid of the facade drawings. Render once per page. */
export function SceneDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="street-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0 H0 V20" fill="none" stroke="#E3D8C5" strokeWidth="0.6" />
        </pattern>
        <linearGradient id="street-lit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE9CC" />
          <stop offset="1" stopColor="#FFC98F" />
        </linearGradient>
        <radialGradient id="street-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FF8A3D" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FF8A3D" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/** Paper sky and a faint far skyline that drifts as the street moves. */
export function SceneBackdrop() {
  return (
    <>
      <rect width="560" height="400" fill="#F4EEE3" />
      <rect width="560" height="400" fill="url(#street-grid)" />
      <path
        className="ic-street-back"
        fill="#E4CFA9"
        opacity="0.45"
        d="M-40 340 V250 H30 V210 H70 V260 H350 V190 H400 V230 H460 V160 H500 V240 H600 V340 Z"
      />
    </>
  );
}
