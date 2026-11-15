'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Bot, RotateCw, AlertCircle } from 'lucide-react';
import { AgentStudioForm } from '@/components/agents/AgentStudioForm';

export default function EditAgentPage() {
  const params = useParams();
  const agentId = params?.id as string;

  const [agent, setAgent] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!agentId) return;
    const fetchAgent = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`/api/agents/${agentId}`);
        if (!res.ok) {
          throw new Error(`Failed to load agent (${res.status})`);
        }
        const data = await res.json();
        setAgent(data.agent);
      } catch (err: any) {
        setError(err.message || 'Error loading agent');
      } finally {
        setLoading(false);
      }
    };
    fetchAgent();
  }, [agentId]);

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center space-y-3">
        <RotateCw className="w-8 h-8 text-brand animate-spin" />
        <p className="text-sm text-zinc-400">Loading agent configuration...</p>
      </div>
    );
  }

  if (error || !agent) {
    return (
      <div className="p-8 max-w-4xl mx-auto space-y-4">
        <Link href="/dashboard/agents" className="hover:text-white flex items-center gap-1 text-xs text-zinc-400">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Agents
        </Link>
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error || 'Agent not found'}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-zinc-400">
        <Link href="/dashboard/agents" className="hover:text-white flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Agents
        </Link>
        <span>/</span>
        <span className="text-zinc-200">{agent.name}</span>
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <Bot className="w-6 h-6 text-brand" />
          Agent Studio — {agent.name}
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Modify agent instructions, switch voices, adjust telephony parameters, or synchronize changes to Bolna.
        </p>
      </div>

      <AgentStudioForm initialData={agent} agentId={agentId} />
    </div>
  );
}
