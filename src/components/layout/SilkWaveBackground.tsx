import React from 'react';

/**
 * Clean Canvas Ambient Background
 * Provides a calm, neutral #F4F4F5 workspace backdrop with an ultra-subtle dot grid
 * so SaaS dashboards, tables, and forms remain crisp and distraction-free.
 */
export function SilkWaveBackground() {
  return (
    <div
      className="fixed inset-0 pointer-events-none -z-10 overflow-hidden select-none bg-[#F4F4F5]"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage: 'radial-gradient(rgba(24, 24, 27, 0.05) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.7) 0%, transparent 65%)',
        }}
      />
    </div>
  );
}

export default SilkWaveBackground;
