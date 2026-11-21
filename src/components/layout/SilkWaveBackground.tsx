'use client';

import React from 'react';

/**
 * Reusable Silk Wave Ambient Background Component
 * Provides a warm porcelain/cream canvas (#FAF6F0), 3D fluid silk wave ribbons,
 * warm peach/amber/orange contour curves, and subtle dot matrix pattern.
 * Fixed with -z-10 and pointer-events-none so it renders seamlessly behind all content.
 */
export function SilkWaveBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden select-none" aria-hidden="true">
      {/* Soft Multi-Radial Ambient Glow Backdrop */}
      <div
        className="absolute inset-0 w-full h-full"
        style={{
          background:
            'radial-gradient(circle at 85% 15%, rgba(255, 175, 120, 0.28) 0%, rgba(255, 230, 215, 0.18) 35%, transparent 65%), radial-gradient(circle at 10% 80%, rgba(255, 190, 140, 0.22) 0%, rgba(254, 245, 238, 0.12) 40%, transparent 70%), radial-gradient(circle at 50% 30%, rgba(255, 248, 242, 0.9) 0%, transparent 60%), linear-gradient(135deg, #FFFDFB 0%, #FAF6F0 45%, #F5EFE6 100%)',
        }}
      />

      {/* Dynamic 3D Layered Flowing Silk Wave Ribbons & Dot Matrix */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1600 900"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
      >
        <defs>
          {/* Silk Ribbon 1 Gradient Fill */}
          <linearGradient id="silkRibbonFill1" x1="0.1" y1="0" x2="0.9" y2="0.8">
            <stop offset="0%" stopColor="#FF7A1A" stopOpacity="0.22" />
            <stop offset="35%" stopColor="#FFAC70" stopOpacity="0.14" />
            <stop offset="70%" stopColor="#FFD8C0" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#FAF6F0" stopOpacity="0.01" />
          </linearGradient>

          {/* Silk Ribbon 2 Gradient Fill */}
          <linearGradient id="silkRibbonFill2" x1="0.8" y1="0.2" x2="0.2" y2="0.9">
            <stop offset="0%" stopColor="#FFA666" stopOpacity="0.18" />
            <stop offset="45%" stopColor="#FFCEAD" stopOpacity="0.10" />
            <stop offset="100%" stopColor="#FAF6F0" stopOpacity="0" />
          </linearGradient>

          {/* Primary Sharp Contour Wave Stroke */}
          <linearGradient id="waveStrokePrimary" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.6" />
            <stop offset="40%" stopColor="#FF9447" stopOpacity="0.75" />
            <stop offset="75%" stopColor="#FFC299" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#FFE5D4" stopOpacity="0.1" />
          </linearGradient>

          {/* Secondary Soft Contour Wave Stroke */}
          <linearGradient id="waveStrokeSecondary" x1="0.2" y1="0" x2="0.9" y2="0.8">
            <stop offset="0%" stopColor="#FFA86B" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#FFC7A3" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFF0E6" stopOpacity="0.05" />
          </linearGradient>

          {/* Fine Harmonic Shimmer Stroke */}
          <linearGradient id="waveStrokeFine" x1="0" y1="0.3" x2="1" y2="0.7">
            <stop offset="0%" stopColor="#FF8533" stopOpacity="0.3" />
            <stop offset="50%" stopColor="#FFA86B" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#FFD6BA" stopOpacity="0.1" />
          </linearGradient>

          {/* Upper Right Warm Sunset Radial Flare */}
          <radialGradient id="topSunsetGlow" cx="88%" cy="12%" r="45%">
            <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.18" />
            <stop offset="40%" stopColor="#FFA45E" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#FAF6F0" stopOpacity="0" />
          </radialGradient>

          {/* Dot Matrix Pattern */}
          <pattern id="silkDotGrid" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.25" fill="#DDB08E" fillOpacity="0.5" />
          </pattern>
        </defs>

        {/* Top-Right Ambient Glow Flare */}
        <rect width="100%" height="100%" fill="url(#topSunsetGlow)" />

        {/* Upper Center Dot Matrix Grid Pattern */}
        <rect x="42%" y="10" width="220" height="85" fill="url(#silkDotGrid)" />

        {/* 1. BROAD SILK RIBBON 1 — Sweeping diagonal drape across upper-right */}
        <path
          d="M -120 220 
             C 350 140, 720 320, 1140 130 
             C 1340 40, 1520 90, 1720 180 
             L 1720 380 
             C 1480 280, 1320 200, 1100 290 
             C 680 460, 320 290, -120 400 
             Z"
          fill="url(#silkRibbonFill1)"
        />

        {/* 2. BROAD SILK RIBBON 2 — Flowing lower curve ribbon */}
        <path
          d="M -80 620 
             C 320 490, 780 720, 1260 480 
             C 1460 380, 1600 450, 1720 490 
             L 1720 620 
             C 1550 560, 1420 500, 1220 590 
             C 760 800, 340 630, -80 760 
             Z"
          fill="url(#silkRibbonFill2)"
        />

        {/* 3. PRIMARY HARMONIC CONTOUR WAVE LINES (Layered 3D Silk Curves) */}
        <path
          d="M -150 240 C 320 150, 680 340, 1120 145 C 1320 55, 1500 100, 1750 190"
          stroke="url(#waveStrokePrimary)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M -130 270 C 350 180, 710 365, 1140 175 C 1340 85, 1510 125, 1750 220"
          stroke="url(#waveStrokeSecondary)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M -100 300 C 380 210, 740 390, 1160 205 C 1360 115, 1530 150, 1750 250"
          stroke="url(#waveStrokeFine)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M -80 330 C 400 240, 770 415, 1180 235 C 1380 145, 1540 175, 1750 280"
          stroke="url(#waveStrokeSecondary)"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeDasharray="6 3"
          opacity="0.6"
        />

        {/* 4. MID-PAGE UNDULATING ACCENT CURVES */}
        <path
          d="M -120 520 C 340 380, 780 640, 1220 370 C 1420 250, 1580 320, 1750 380"
          stroke="url(#waveStrokePrimary)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M -100 550 C 360 410, 800 665, 1240 400 C 1440 280, 1600 345, 1750 410"
          stroke="url(#waveStrokeSecondary)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M -70 580 C 390 440, 820 690, 1260 430 C 1460 310, 1620 370, 1750 440"
          stroke="url(#waveStrokeFine)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* 5. LOWER DEPTH FLOWING CURVES */}
        <path
          d="M -100 820 C 420 680, 880 920, 1340 680 C 1500 590, 1630 680, 1750 720"
          stroke="url(#waveStrokePrimary)"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.75"
        />
        <path
          d="M -80 850 C 440 710, 900 945, 1360 710 C 1520 620, 1640 705, 1750 750"
          stroke="url(#waveStrokeSecondary)"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.6"
        />
      </svg>
    </div>
  );
}

export default SilkWaveBackground;
