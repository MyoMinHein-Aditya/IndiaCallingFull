'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Bot,
  RotateCw,
  AlertCircle,
  Sliders,
  PhoneCall,
  BookOpen,
} from 'lucide-react';
import { AgentStudioForm } from '@/components/agents/AgentStudioForm';
import { ContextualCallLogs } from '@/components/contextual/ContextualCallLogs';
import { ContextualKnowledgeView } from '@/components/contextual/ContextualKnowledgeView';

type AgentDetailTab = 'studio' | 'calls' | 'knowledge';

export default function EditAgentPage() {
  const params = useParams();
  const agentId = params?.id as string;

  const [agent, setAgent] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AgentDetailTab>('studio');

  const fetchAgent = useCallback(async () => {
    if (!agentId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/agents/${agentId}?_t=${Date.now()}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || errData.error || `Failed to load agent (${res.status})`);
      }
      const data = await res.json();
      setAgent(data.agent);
    } catch (err: any) {
      setError(err.message || 'Error loading agent');
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    fetchAgent();
  }, [fetchAgent]);

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center space-y-3">
        <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
        <p className="text-xs text-[#71717A]">Loading agent configuration...</p>
      </div>
    );
  }

  if (error || !agent) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-4">
        <Link
          href="/dashboard/agents"
          className="hover:text-[#121214] flex items-center gap-1 text-xs text-[#71717A] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Agents</span>
        </Link>
        <div className="p-6 rounded-2xl bg-white border border-rose-200 shadow-xs flex flex-col items-start gap-4">
          <div className="flex items-center gap-3 text-rose-700 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error || 'Agent not found'}</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={fetchAgent}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white shadow-xs transition-all"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <Link
              href="/dashboard/agents"
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#F4F5F7] hover:bg-[#F4F4F5] text-[#121214] border border-[#E5E7EB]"
            >
              Return to Agents List
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      {/* Navigation breadcrumb */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-[#71717A]">
          <Link
            href="/dashboard/agents"
            className="hover:text-[#121214] flex items-center gap-1 transition-colors font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>AI Agents</span>
          </Link>
          <span>/</span>
          <span className="text-[#121214] font-semibold">{agent.name}</span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
            agent.sync_status === 'SYNCED'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-amber-50 text-amber-700 border-amber-200'
          }`}>
            {agent.sync_status}
          </span>
          <span className="text-[11px] text-[#71717A] font-mono">
            ID: {agentId.slice(0, 8)}...
          </span>
        </div>
      </div>

      {/* Contextual Sub-View Navigation Tabs */}
      <div className="flex items-center gap-1.5 bg-[#F4F5F7] p-1.5 rounded-2xl border border-[#E5E7EB] overflow-x-auto scrollbar-none text-xs font-semibold">
        <button
          onClick={() => setActiveTab('studio')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'studio'
              ? 'bg-white text-[#121214] shadow-xs border border-[#E5E7EB]'
              : 'text-[#71717A] hover:text-[#121214]'
          }`}
        >
          <Sliders className={`w-3.5 h-3.5 ${activeTab === 'studio' ? 'text-[#FF6A00]' : ''}`} />
          <span>Configuration Studio</span>
        </button>

        <button
          onClick={() => setActiveTab('calls')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'calls'
              ? 'bg-white text-[#121214] shadow-xs border border-[#E5E7EB]'
              : 'text-[#71717A] hover:text-[#121214]'
          }`}
        >
          <PhoneCall className={`w-3.5 h-3.5 ${activeTab === 'calls' ? 'text-[#FF6A00]' : ''}`} />
          <span>Call Logs &amp; Dispatches</span>
        </button>

        <button
          onClick={() => setActiveTab('knowledge')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'knowledge'
              ? 'bg-white text-[#121214] shadow-xs border border-[#E5E7EB]'
              : 'text-[#71717A] hover:text-[#121214]'
          }`}
        >
          <BookOpen className={`w-3.5 h-3.5 ${activeTab === 'knowledge' ? 'text-[#FF6A00]' : ''}`} />
          <span>Associated Knowledge</span>
        </button>
      </div>

      {/* Render Active Sub-View */}
      {activeTab === 'studio' && (
        <AgentStudioForm initialData={agent} agentId={agentId} />
      )}

      {activeTab === 'calls' && (
        <ContextualCallLogs agentId={agentId} />
      )}

      {activeTab === 'knowledge' && (
        <ContextualKnowledgeView agentId={agentId} />
      )}
    </div>
  );
}
