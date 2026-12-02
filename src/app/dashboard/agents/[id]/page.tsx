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
import { effectiveIsActive, syncStatusMeta, voiceLabel, languageLabel } from '@/components/agents/agentDisplay';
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
      <div className="min-h-screen bg-[#F5F1E8]">
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          <DetailPanelSkeleton />
        </div>
      </div>
    );
  }

  if (error || !agent) {
    return (
      <div className="min-h-screen bg-[#F5F1E8]">
        <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-5">
          <Link
            href="/dashboard/agents"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E6556] hover:text-[#17150F] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to agents</span>
          </Link>

          <Card className="border-[#FECACA]">
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 text-[#B91C1C] text-sm font-medium">
                <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center shrink-0">
                  <AlertCircle className="w-4 h-4 text-[#DC2626]" />
                </div>
                <span>{error || 'We couldn’t find this agent. It may have been deleted.'}</span>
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
                    All agents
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
    <div className="min-h-screen bg-[#F5F1E8]">
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: 'Agents', href: '/dashboard/agents' },
            { label: agent.name },
          ]}
          title={agent.name}
          subtitle={
            agent.objective ||
            agent.description ||
            `${agent.agent_mode === 'INBOUND' ? 'Inbound' : 'Outbound'} agent speaking ${languageLabel(agent.primary_language)} as ${voiceLabel(agent.voice_provider, agent.voice_id)}.`
          }
          badge={
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant={effectiveIsActive(agent) ? 'success' : 'neutral'} dot>
                {effectiveIsActive(agent) ? 'Active' : 'Paused'}
              </Badge>
              <Badge variant={syncStatusMeta(agent.sync_status).variant}>
                {syncStatusMeta(agent.sync_status).label}
              </Badge>
            </div>
          }
          actions={
            <Link href="/dashboard/agents">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
                All agents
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
            { id: 'studio', label: 'Configuration', icon: <Sliders className="w-3.5 h-3.5" /> },
            { id: 'calls', label: 'Calls', icon: <PhoneCall className="w-3.5 h-3.5" /> },
            { id: 'knowledge', label: 'Knowledge', icon: <BookOpen className="w-3.5 h-3.5" /> },
          ]}
        />

        {/* Kept mounted while other tabs are open so unsaved edits are not lost. */}
        <div hidden={activeTab !== 'studio'}>
          <AgentStudioForm
            key={agentId}
            initialData={agent}
            agentId={agentId}
            onSaved={(saved) => setAgent((prev: any) => ({ ...(prev || {}), ...saved }))}
          />
        </div>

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
