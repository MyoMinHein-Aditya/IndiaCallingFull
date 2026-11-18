'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Bot } from 'lucide-react';
import { AgentStudioForm } from '@/components/agents/AgentStudioForm';

export default function CreateAgentPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#78716C]">
        <Link
          href="/dashboard/agents"
          className="hover:text-[#292524] flex items-center gap-1 transition-colors font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>AI Agents</span>
        </Link>
        <span>/</span>
        <span className="text-[#292524] font-semibold">Create New Agent</span>
      </div>

      <div className="border-b border-[#E7E0D5] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#292524] flex items-center gap-2.5">
          <Bot className="w-6 h-6 text-[#FF6A00]" />
          Agent Studio — Create Agent
        </h1>
        <p className="text-xs text-[#78716C] mt-1">
          Configure master prompt, Indic voice accents, inference engine, calling windows, and lead extraction schemas.
        </p>
      </div>

      <AgentStudioForm />
    </div>
  );
}