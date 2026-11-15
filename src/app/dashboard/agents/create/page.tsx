'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Bot } from 'lucide-react';
import { AgentStudioForm } from '@/components/agents/AgentStudioForm';

export default function CreateAgentPage() {
  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-zinc-400">
        <Link href="/dashboard/agents" className="hover:text-white flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Agents
        </Link>
        <span>/</span>
        <span className="text-zinc-200">Create New Voice Agent</span>
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <Bot className="w-6 h-6 text-brand" />
          Agent Studio — Create Agent
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Configure prompt canvas, reasoning engine, Indian voice synthesis, calling boundaries, and extraction schemas.
        </p>
      </div>

      <AgentStudioForm />
    </div>
  );
}
