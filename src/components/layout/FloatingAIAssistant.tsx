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

  return (
    <>
      {/* Floating Action Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="fixed bottom-6 right-6 z-40 bg-[#121214] hover:bg-neutral-800 text-white p-3.5 rounded-full shadow-2xl flex items-center gap-2 transition-all duration-200 active:scale-95 group"
        aria-label="Toggle AI Assistant"
      >
        <Sparkles className="w-5 h-5 text-[#FF6A00] animate-pulse" />
        <span className="text-xs font-bold tracking-wide pr-1">AI Assistant</span>
      </button>

      {/* Floating Chat Modal Panel — Dynamically Loaded */}
      {isOpen && <AIAssistantModal onClose={() => setIsOpen(false)} />}
    </>
  );
}

export default FloatingAIAssistant;
