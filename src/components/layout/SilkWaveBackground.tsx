import React from 'react';

/**
 * Architectural ivory backdrop: warm paper tone with a very faint column grid,
 * like a drafting sheet. Purely decorative and fixed behind all content.
 */
export function SilkWaveBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden select-none ic-paper" aria-hidden="true">
      <div
        className="absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(110, 101, 86, 0.06) 1px, transparent 1px)',
          backgroundSize: '120px 100%',
          maskImage: 'linear-gradient(to bottom, black, transparent 70%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black, transparent 70%)',
        }}
      />
    </div>
  );
}

export default SilkWaveBackground;
