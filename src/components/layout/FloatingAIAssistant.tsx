'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Sparkles } from 'lucide-react';

const AIAssistantModal = dynamic(
  () => import('./AIAssistantModal'),
  { ssr: false }
);

export function FloatingAIAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);

  const handleToggle = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) setHasOpened(true);
      return next;
    });
  };

  return (
    <>
      {/* Floating Action Trigger Button */}
      <button
        type="button"
        onClick={handleToggle}
        className="fixed bottom-6 right-6 z-40 bg-[#17150F] hover:bg-[#26231E] text-white px-4 py-3 rounded-full border border-[#26231E] shadow-[0_10px_28px_rgba(23,21,15,0.22)] flex items-center gap-2 transition-all duration-150 active:scale-95 group cursor-pointer"
        aria-label="Toggle AI Assistant"
        aria-expanded={isOpen}
      >
        <Sparkles className="w-4 h-4 text-[#E65C00]" />
        <span className="text-xs font-semibold tracking-wide">AI Assistant</span>
      </button>

      {/* Floating Chat Modal Panel — Loaded on first open, preserved in DOM */}
      {hasOpened && (
        <div className={isOpen ? 'contents' : 'hidden'}>
          <AIAssistantModal onClose={() => setIsOpen(false)} />
        </div>
      )}
    </>
  );
}

export default FloatingAIAssistant;
