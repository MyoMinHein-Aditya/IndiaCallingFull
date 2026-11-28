'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  RotateCw,
  AlertCircle,
  Sliders,
  PhoneCall,
  BookOpen,
} from 'lucide-react';
import { AgentStudioForm } from '@/components/agents/AgentStudioForm';
import { ContextualCallLogs } from '@/components/contextual/ContextualCallLogs';
import { ContextualKnowledgeView } from '@/components/contextual/ContextualKnowledgeView';
import {
  PageHeader,
  Badge,
  Button,
  Tabs,
  Card,
  CardContent,
  DetailPanelSkeleton,
} from '@/components/ui';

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
      <div className="min-h-screen bg-[#F4F4F5]">
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          <DetailPanelSkeleton />
        </div>
      </div>
    );
  }

  if (error || !agent) {
    return (
      <div className="min-h-screen bg-[#F4F4F5]">
        <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-5">
          <Link
            href="/dashboard/agents"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A] hover:text-[#18181B] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to AI Agents</span>
          </Link>

          <Card className="border-[#FECACA]">
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 text-[#B91C1C] text-sm font-medium">
                <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center shrink-0">
                  <AlertCircle className="w-4 h-4 text-[#DC2626]" />
                </div>
                <span>{error || 'Agent not found'}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={fetchAgent}
                  leftIcon={<RotateCw className="w-3.5 h-3.5" />}
                >
                  Retry
                </Button>
                <Link href="/dashboard/agents">
                  <Button type="button" variant="outline" size="sm">
                    Return to Agents List
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F4F5]">
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: 'AI Agents', href: '/dashboard/agents' },
            { label: agent.name },
          ]}
          title={agent.name}
          subtitle={agent.objective || agent.description || 'Configure voice behavior, prompts, knowledge grounding, and calling rules.'}
          badge={
            <div className="flex items-center gap-2 flex-wrap">
              <Badge
                variant={agent.sync_status === 'SYNCED' ? 'success' : agent.sync_status === 'FAILED' ? 'error' : 'warning'}
                dot
              >
                {agent.sync_status || 'DRAFT'}
              </Badge>
              <Badge variant={agent.is_active === false ? 'neutral' : 'orange'}>
                {agent.is_active === false ? 'Paused' : 'Active'}
              </Badge>
              <span className="text-[11px] text-[#71717A] font-mono bg-white border border-[#E4E4E7] px-2 py-0.5 rounded-lg">
                ID: {agentId.slice(0, 8)}...
              </span>
            </div>
          }
          actions={
            <Link href="/dashboard/agents">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
                All Agents
              </Button>
            </Link>
          }
        />

        <Tabs
          variant="pills"
          ariaLabel="Agent workspace sections"
          value={activeTab}
          onChange={(id) => setActiveTab(id as AgentDetailTab)}
          items={[
            { id: 'studio', label: 'Agent Builder Studio', icon: <Sliders className="w-3.5 h-3.5" /> },
            { id: 'calls', label: 'Call Logs & Dispatches', icon: <PhoneCall className="w-3.5 h-3.5" /> },
            { id: 'knowledge', label: 'Associated Knowledge', icon: <BookOpen className="w-3.5 h-3.5" /> },
          ]}
        />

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
    </div>
  );
}
