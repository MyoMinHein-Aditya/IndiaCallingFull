'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Bot,
  Plus,
  RotateCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  PhoneCall,
  Copy,
  Check,
  LayoutGrid,
  List,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Search,
  GitBranch,
  Pause,
  Play,
  Mail,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  Button,
  Card,
  Input,
  Textarea,
  Select,
  FormField,
  Badge,
  Modal,
  Tabs,
  DataTable,
  DataTableColumn,
  PageHeader,
  EmptyState,
  Tooltip,
  AgentCardSkeleton,
  TableSkeleton,
  IndiaPhoneInput,
  useToast,
  useConfirm,
} from '@/components/ui';
import {
  voiceLabel,
  languageLabel,
  effectiveIsActive,
  syncStatusMeta,
  formatRelative,
} from '@/components/agents/agentDisplay';

interface SubAgent {
  id: string;
  parent_agent_id: string;
  name: string;
  agent_role: string;
  is_active: boolean;
  sync_status: string;
  bolna_agent_id: string | null;
  primary_language?: string;
  voice_provider?: string;
  voice_id?: string;
  created_at: string;
}

interface Agent {
  id: string;
  name: string;
  description: string;
  objective: string;
  agent_type: string;
  agent_mode: string;
  is_active: boolean;
  sync_status: 'DRAFT' | 'SYNCED' | 'FAILED' | 'PENDING' | 'OUT_OF_SYNC' | string;
  bolna_agent_id: string | null;
  primary_language: string;
  voice_provider: string;
  voice_id: string;
  llm_provider: string;
  llm_model: string;
  last_synced_at: string | null;
  sync_error: string | null;
  created_at: string;
  updated_at?: string | null;
  canonical_config?: any;
  is_subagent?: boolean;
  parent_agent_id?: string | null;
  agent_role?: string | null;
  subAgents?: SubAgent[];
}

type StatusFilter = 'ALL' | 'SYNCED' | 'DRAFT' | 'SUBAGENTS';

export default function AgentsPage() {
  useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [subAgentsMap, setSubAgentsMap] = useState<Record<string, SubAgent[]>>({});
  const [loadingSubagents, setLoadingSubagents] = useState<Record<string, boolean>>({});
  const [expandedMainAgents, setExpandedMainAgents] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add Sub-Agent Modal
  const [subAgentModalOpen, setSubAgentModalOpen] = useState(false);
  const [targetMainAgent, setTargetMainAgent] = useState<Agent | null>(null);
  const [subAgentForm, setSubAgentForm] = useState({
    name: '',
    agentRole: 'SPECIALIST',
    description: '',
    customPrompt: '',
  });
  const [creatingSubAgent, setCreatingSubAgent] = useState(false);

  // Test Call Modal state
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [testPhone, setTestPhone] = useState('');
  const [testCalling, setTestCalling] = useState(false);
  const [testCallResult, setTestCallResult] = useState<any | null>(null);
  const [testCallError, setTestCallError] = useState<string | null>(null);
  const [syncingAgentId, setSyncingAgentId] = useState<string | null>(null);
  const [togglingAgentId, setTogglingAgentId] = useState<string | null>(null);
  const [showWorkloadPlanner, setShowWorkloadPlanner] = useState(false);

  // Managed Prompt Support Request State
  const [showSupportRequestModal, setShowSupportRequestModal] = useState(false);
  const [supportRequestedSuccess, setSupportRequestedSuccess] = useState(false);
  const [supportUseCase, setSupportUseCase] = useState('');

  // Workload Call Distribution Simulator
  const [distSimTotalCalls, setDistSimTotalCalls] = useState(10);
  const [distSimSelectedAgents, setDistSimSelectedAgents] = useState<string[]>([]);

  const fetchAgents = useCallback(async (includeSubagents = false) => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (includeSubagents) {
        params.set('includeSubagents', 'true');
      }
      params.set('_t', String(Date.now()));

      const res = await fetch(`/api/agents?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Failed to load agents');
      }
      const data = await res.json();
      const loadedAgents: Agent[] = data.agents || [];
      setAgents(loadedAgents);

      // Pre-select first 2 main agents for distribution simulator if none selected
      setDistSimSelectedAgents((prev) =>
        prev.length === 0 && loadedAgents.length > 0
          ? loadedAgents.slice(0, 2).map((a) => a.id)
          : prev
      );
    } catch (err: any) {
      setError(err.message || 'Error fetching agents');
      toast.error('Failed to load agents');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const [syncingAllWithBolna, setSyncingAllWithBolna] = useState(false);

  const handleSyncAllWithBolna = async () => {
    try {
      setSyncingAllWithBolna(true);
      const bolnaAgents = agents.filter(
        (a) => a.bolna_agent_id && !a.bolna_agent_id.startsWith('local-') && !a.bolna_agent_id.startsWith('mock-')
      );
      if (bolnaAgents.length === 0) {
        toast.info('No agents are linked to voice engine yet.');
        return;
      }

      let syncedCount = 0;
      for (const ag of bolnaAgents) {
        try {
          const res = await fetch(`/api/agents/${ag.id}/sync?direction=reverse`, { method: 'POST' });
          if (res.ok) syncedCount++;
        } catch {
          // continue
        }
      }

      await fetchAgents(statusFilter === 'SUBAGENTS');
      toast.success(`Pulled ${syncedCount} of ${bolnaAgents.length} agent${bolnaAgents.length === 1 ? '' : 's'} from voice engine`);
    } catch (err: any) {
      toast.error(err.message || 'Error syncing with voice engine');
    } finally {
      setSyncingAllWithBolna(false);
    }
  };

  // Read initial query params safely on client mount
  useEffect(() => {
    if (typeof window === 'undefined') {
      fetchAgents(false);
      return;
    }
    const urlParams = new URLSearchParams(window.location.search);
    const filterParam = urlParams.get('filter')?.toUpperCase();
    const includeSubParam = urlParams.get('includeSubagents') === 'true';

    if (filterParam === 'SUBAGENTS' || includeSubParam) {
      setStatusFilter('SUBAGENTS');
      fetchAgents(true);
    } else if (filterParam === 'SYNCED' || filterParam === 'DRAFT') {
      setStatusFilter(filterParam as StatusFilter);
      fetchAgents(false);
    } else {
      fetchAgents(false);
    }
  }, [fetchAgents]);

  const handleFilterChange = (nextFilter: StatusFilter) => {
    setStatusFilter(nextFilter);
    const shouldIncludeSubagents = nextFilter === 'SUBAGENTS';

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextFilter === 'ALL') {
        url.searchParams.delete('filter');
        url.searchParams.delete('includeSubagents');
      } else {
        url.searchParams.set('filter', nextFilter);
        if (shouldIncludeSubagents) {
          url.searchParams.set('includeSubagents', 'true');
        } else {
          url.searchParams.delete('includeSubagents');
        }
      }
      window.history.replaceState({}, '', url.toString());
    }

    fetchAgents(shouldIncludeSubagents);
  };

  const toggleExpand = async (agentId: string) => {
    const nextState = !expandedMainAgents[agentId];
    setExpandedMainAgents((prev) => ({
      ...prev,
      [agentId]: nextState,
    }));

    if (nextState && !subAgentsMap[agentId] && !loadingSubagents[agentId]) {
      try {
        setLoadingSubagents((prev) => ({ ...prev, [agentId]: true }));
        const subRes = await fetch(`/api/agents/${agentId}/subagents`);
        if (subRes.ok) {
          const subData = await subRes.json();
          if (subData.subAgents) {
            setSubAgentsMap((prev) => ({
              ...prev,
              [agentId]: subData.subAgents,
            }));
          }
        }
      } catch {
        // Non-blocking
      } finally {
        setLoadingSubagents((prev) => ({ ...prev, [agentId]: false }));
      }
    }
  };

  const handleOpenAddSubAgent = (agent: Agent) => {
    setTargetMainAgent(agent);
    setSubAgentForm({
      name: `${agent.name} - Specialist`,
      agentRole: 'SPECIALIST',
      description: `Specialized child agent inherited from ${agent.name}`,
      customPrompt: '',
    });
    setSubAgentModalOpen(true);
  };

  const handleCreateSubAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetMainAgent || !subAgentForm.name.trim()) return;

    try {
      setCreatingSubAgent(true);
      const res = await fetch(`/api/agents/${targetMainAgent.id}/subagents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: subAgentForm.name.trim(),
          agentRole: subAgentForm.agentRole,
          description: subAgentForm.description,
          customPrompt: subAgentForm.customPrompt,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create sub-agent');
      }

      toast.success('Sub-agent created');
      setSubAgentModalOpen(false);

      const subRes = await fetch(`/api/agents/${targetMainAgent.id}/subagents`);
      if (subRes.ok) {
        const subData = await subRes.json();
        setSubAgentsMap((prev) => ({
          ...prev,
          [targetMainAgent.id]: subData.subAgents || [],
        }));
      }
      setExpandedMainAgents((prev) => ({ ...prev, [targetMainAgent.id]: true }));
      if (statusFilter === 'SUBAGENTS') {
        fetchAgents(true);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to create sub-agent');
    } finally {
      setCreatingSubAgent(false);
    }
  };

  const handleDeleteAgent = async (agentId: string, agentName: string) => {
    const ok = await confirm({
      title: `Delete ${agentName}?`,
      message: 'This permanently removes the agent configuration and unlinks it from voice engine. Campaigns using it will need a new agent. This cannot be undone.',
      confirmText: 'Delete agent',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/agents/${agentId}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to delete agent');
      }
      toast.success(`Deleted ${agentName}`);
      setAgents((prev) => prev.filter((a) => a.id !== agentId));
    } catch (err: any) {
      toast.error(err.message || 'Error deleting agent');
    }
  };

  const handleSyncAgent = async (agent: Agent) => {
    try {
      setSyncingAgentId(agent.id);
      const res = await fetch(`/api/agents/${agent.id}/sync`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to sync agent with voice cloud');
      }
      if (data.success === false || (data.syncStatus && data.syncStatus !== 'SYNCED')) {
        throw new Error(data.error || data.message || 'Voice engine did not accept the agent');
      }
      toast.success('Agent synced to voice engine');
      setAgents((prev) =>
        prev.map((a) =>
          a.id === agent.id
            ? { ...a, sync_status: 'SYNCED', bolna_agent_id: data.bolnaAgentId || a.bolna_agent_id }
            : a
        )
      );
      if (selectedAgent && selectedAgent.id === agent.id) {
        setSelectedAgent((prev) =>
          prev
            ? { ...prev, sync_status: 'SYNCED', bolna_agent_id: data.bolnaAgentId || prev.bolna_agent_id }
            : null
        );
      }
      setTestCallError(null);
    } catch (err: any) {
      toast.error(err.message || 'Error syncing agent');
    } finally {
      setSyncingAgentId(null);
    }
  };

  const handleTestCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgent || !testPhone.trim()) return;

    try {
      setTestCalling(true);
      setTestCallError(null);
      setTestCallResult(null);

      const res = await fetch(`/api/agents/${selectedAgent.id}/test-call`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: testPhone.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error((data.reason ? `${data.reason}${data.nextPermittedWindow ? ` Next window: ${typeof data.nextPermittedWindow === 'string' ? data.nextPermittedWindow : JSON.stringify(data.nextPermittedWindow)}.` : ''}` : '') || data.error || data.message || 'Test call failed to initiate');
      }

      setTestCallResult(data);
      toast.success('Test call queued');
    } catch (err: any) {
      setTestCallError(err.message || 'Call dispatch failed');
      toast.error(err.message || 'Call dispatch failed');
    } finally {
      setTestCalling(false);
    }
  };

  const copyGatewayId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    toast.success('Voice engine agent id copied');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Pause / activate. The agents PUT endpoint keeps every other field as stored and
  // persists the flag in canonical_config.isActive.
  const handleToggleActive = async (agent: Agent) => {
    const next = !effectiveIsActive(agent);
    try {
      setTogglingAgentId(agent.id);
      const res = await fetch(`/api/agents/${agent.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        // Send the stored canonical config back unchanged (plus the flag): the endpoint falls back to
        // stale columns for some fields (e.g. voice model) when they are omitted.
        body: JSON.stringify({
          isActive: next,
          is_active: next,
          ...(agent.canonical_config?.voiceModel || agent.canonical_config?.ttsModel
            ? { voiceModel: agent.canonical_config.voiceModel || agent.canonical_config.ttsModel }
            : {}),
          canonicalConfig: { ...(agent.canonical_config || {}), isActive: next },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || 'Could not update the agent');
      const saved = data.agent;
      setAgents((prev) =>
        prev.map((a) =>
          a.id === agent.id
            ? {
                ...a,
                ...(saved || {}),
                canonical_config: { ...(saved?.canonical_config || a.canonical_config || {}), isActive: next },
              }
            : a
        )
      );
      toast.success(next ? `${agent.name} is active` : `${agent.name} is paused`);
    } catch (err: any) {
      toast.error(err.message || 'Could not update the agent');
    } finally {
      setTogglingAgentId(null);
    }
  };

  const openTestCallModal = (agent: Agent) => {
    setSelectedAgent(agent);
    setTestPhone('');
    setTestCallResult(null);
    setTestCallError(null);
    setTestModalOpen(true);
  };

  const filteredAgents = agents.filter((a) => {
    if (!a) return false;
    const agentName = a.name || '';
    const agentObj = a.objective || '';
    const agentDesc = a.description || '';
    const bolnaId = a.bolna_agent_id || '';
    const voiceName = voiceLabel(a.voice_provider, a.voice_id);

    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q ||
      agentName.toLowerCase().includes(q) ||
      agentObj.toLowerCase().includes(q) ||
      agentDesc.toLowerCase().includes(q) ||
      bolnaId.toLowerCase().includes(q) ||
      voiceName.toLowerCase().includes(q);

    const matchStatus =
      (statusFilter === 'ALL' && !a.is_subagent) ||
      (statusFilter === 'SYNCED' && !a.is_subagent && a.sync_status === 'SYNCED') ||
      (statusFilter === 'DRAFT' && !a.is_subagent && a.sync_status !== 'SYNCED') ||
      (statusFilter === 'SUBAGENTS' && Boolean(a.is_subagent));

    return matchSearch && matchStatus;
  });


  const mainAgents = agents.filter((a) => a && !a.is_subagent);
  const activeCount = mainAgents.filter((a) => effectiveIsActive(a)).length;
  const syncedCount = mainAgents.filter((a) => a.sync_status === 'SYNCED').length;

  const renderSyncBadge = (syncStatus: string) => {
    const meta = syncStatusMeta(syncStatus);
    return (
      <Badge variant={meta.variant} size="sm">
        {meta.label}
      </Badge>
    );
  };

  const renderActiveBadge = (agent: Agent) => {
    const active = effectiveIsActive(agent);
    return (
      <Badge variant={active ? 'success' : 'neutral'} dot size="sm">
        {active ? 'Active' : 'Paused'}
      </Badge>
    );
  };

  const activityLine = (agent: Agent) => {
    const updated = formatRelative(agent.updated_at || null);
    const synced = formatRelative(agent.last_synced_at);
    if (agent.sync_status === 'SYNCED' && synced) return `Synced ${synced}`;
    if (updated) return `Updated ${updated}`;
    const created = formatRelative(agent.created_at);
    return created ? `Created ${created}` : null;
  };

  const tableColumns: DataTableColumn<Agent>[] = [
    {
      key: 'name',
      header: 'Agent',
      render: (agent) => (
        <div className="min-w-0">
          <Link
            href={`/dashboard/agents/${agent.id}`}
            className="font-medium text-[#17150F] hover:text-[#E65C00] transition-colors truncate block max-w-[260px]"
          >
            {agent.name}
          </Link>
          <div className="text-xs text-[#6E6556] mt-0.5">
            {agent.is_subagent
              ? `Sub-agent${agent.agent_role ? `, ${agent.agent_role.toLowerCase().replace(/_/g, ' ')}` : ''}`
              : agent.agent_mode === 'INBOUND'
              ? 'Inbound'
              : 'Outbound'}
          </div>
        </div>
      ),
    },
    {
      key: 'voice',
      header: 'Voice and language',
      render: (agent) => (
        <div className="text-sm">
          <div className="text-[#17150F]">{voiceLabel(agent.voice_provider, agent.voice_id)}</div>
          <div className="text-xs text-[#6E6556]">{languageLabel(agent.primary_language)}</div>
        </div>
      ),
    },
    {
      key: 'llm_model',
      header: 'Model',
      render: (agent) => <span className="font-mono text-xs text-[#17150F]">{agent.llm_model || 'gpt-4o-mini'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (agent) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          {renderActiveBadge(agent)}
          {renderSyncBadge(agent.sync_status)}
        </div>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (agent) => (
        <div className="flex items-center justify-end gap-1">
          <Link
            href={`/dashboard/agents/${agent.id}`}
            className="inline-flex items-center h-8 px-3 text-xs font-medium rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] text-[#17150F] hover:bg-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
          >
            Edit
          </Link>
          <Button type="button" variant="ghost" size="sm" onClick={() => openTestCallModal(agent)}>
            Test call
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={togglingAgentId === agent.id}
            onClick={() => handleToggleActive(agent)}
          >
            {effectiveIsActive(agent) ? 'Pause' : 'Activate'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Delete ${agent.name}`}
            onClick={() => handleDeleteAgent(agent.id, agent.name)}
            className="px-2 hover:text-[#C62828]"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const supportMailto = `mailto:support@indiacalling.ai?subject=${encodeURIComponent(
    'Managed prompt support request'
  )}&body=${encodeURIComponent(
    `Hello IndiaCalling team,\n\nI'd like help configuring an agent.\n\nUse case: ${supportUseCase || '(describe it here)'}\n`
  )}`;

  return (
    <div className="min-h-screen bg-[#F5F1E8]">
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        <PageHeader
          title="Agents"
          subtitle="Voice agents that place and answer calls for you. Each one has its own prompt, voice and calling rules."
          actions={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => fetchAgents(statusFilter === 'SUBAGENTS')}
                disabled={loading || syncingAllWithBolna}
                aria-label="Refresh agents"
                leftIcon={<RotateCw className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />}
              >
                Refresh
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSyncAllWithBolna}
                disabled={loading || syncingAllWithBolna}
                loading={syncingAllWithBolna}
                title="Pull the latest configuration of every voice engine-linked agent"
              >
                Pull from voice engine
              </Button>
              <Link
                href="/dashboard/agents/create"
                className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium rounded-[10px] bg-[#0C0D11] text-[#FFFDF8] hover:bg-[#26231E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Create agent
              </Link>
            </>
          }
        />

        {/* Summary + toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full lg:max-w-md">
            <Input
              type="search"
              aria-label="Search agents"
              placeholder="Search by name, voice, objective or voice engine id"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
              className="flex-1"
            />
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 flex-wrap">
            {!loading && mainAgents.length > 0 && (
              <p className="text-xs text-[#6E6556] tabular-nums mr-1">
                {mainAgents.length} agent{mainAgents.length === 1 ? '' : 's'}, {activeCount} active, {syncedCount} synced
              </p>
            )}
            <Tabs
              variant="pills"
              ariaLabel="Filter agents"
              value={statusFilter}
              onChange={(id) => handleFilterChange(id as StatusFilter)}
              className="w-auto"
              items={[
                { id: 'ALL', label: 'All' },
                { id: 'SYNCED', label: 'Synced' },
                { id: 'DRAFT', label: 'Not synced' },
                { id: 'SUBAGENTS', label: 'Sub-agents', icon: <GitBranch className="w-3.5 h-3.5" /> },
              ]}
            />

            <div className="flex items-center bg-[#FFFDF8] p-0.5 rounded-[10px] border border-[#E6DFD1]" role="group" aria-label="Layout">
              <Tooltip content="Cards">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  aria-label="Show as cards"
                  aria-pressed={viewMode === 'cards'}
                  className={`p-1.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                    viewMode === 'cards' ? 'bg-[#EDE6D8] text-[#17150F]' : 'text-[#6E6556] hover:text-[#17150F]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                </button>
              </Tooltip>
              <Tooltip content="Table">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-label="Show as table"
                  aria-pressed={viewMode === 'table'}
                  className={`p-1.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                    viewMode === 'table' ? 'bg-[#EDE6D8] text-[#17150F]' : 'text-[#6E6556] hover:text-[#17150F]'
                  }`}
                >
                  <List className="w-4 h-4" aria-hidden="true" />
                </button>
              </Tooltip>
            </div>
          </div>
        </div>

        {error && (
          <div
            className="px-4 py-3 rounded-xl border border-[#F2C9C5] bg-[#FDF1F0] text-[#A61F1F] text-sm flex items-center justify-between gap-3"
            role="alert"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              We couldn&apos;t load your agents. {error}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={() => fetchAgents(statusFilter === 'SUBAGENTS')}>
              Try again
            </Button>
          </div>
        )}

        {/* AGENTS LIST */}
        {loading ? (
          viewMode === 'table' ? (
            <TableSkeleton rows={5} cols={5} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <AgentCardSkeleton key={i} />
              ))}
            </div>
          )
        ) : filteredAgents.length === 0 ? (
          <EmptyState
            icon={<Bot className="w-5 h-5" aria-hidden="true" />}
            title={
              searchQuery
                ? 'No agents match your search'
                : statusFilter === 'SUBAGENTS'
                ? 'No sub-agents yet'
                : statusFilter === 'ALL'
                ? 'Create your first agent'
                : 'No agents in this view'
            }
            description={
              searchQuery
                ? 'Try a different name, voice or voice engine id, or clear the search.'
                : statusFilter === 'SUBAGENTS'
                ? 'Sub-agents are optional specialists attached to a main agent. Add one from any agent card.'
                : statusFilter === 'ALL'
                ? 'An agent holds the prompt, voice and calling rules used on every call. It takes a few minutes to set up.'
                : 'Switch to All to see every agent.'
            }
            action={
              searchQuery ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setSearchQuery('')}>
                  Clear search
                </Button>
              ) : statusFilter === 'ALL' ? (
                <Link
                  href="/dashboard/agents/create"
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-sm font-medium rounded-[10px] bg-[#0C0D11] text-[#FFFDF8] hover:bg-[#26231E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Create your first agent
                </Link>
              ) : (
                <Button type="button" variant="outline" size="sm" onClick={() => handleFilterChange('ALL')}>
                  Show all agents
                </Button>
              )
            }
          />
        ) : viewMode === 'cards' ? (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredAgents.map((agent) => {
              const subAgents = subAgentsMap[agent.id] || [];
              const isExpanded = expandedMainAgents[agent.id];
              const active = effectiveIsActive(agent);
              const activity = activityLine(agent);

              return (
                <li key={agent.id}>
                  <Card className="h-full flex flex-col">
                    <div className="p-5 flex-1 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {agent.is_subagent && <GitBranch className="w-4 h-4 text-[#6E6556]" aria-label="Sub-agent" />}
                            <h2 className="font-display text-lg leading-snug text-[#17150F] truncate">
                              <Link
                                href={`/dashboard/agents/${agent.id}`}
                                className="hover:text-[#E65C00] transition-colors focus-visible:outline-none focus-visible:underline"
                              >
                                {agent.name}
                              </Link>
                            </h2>
                          </div>
                          <p className="text-sm text-[#6E6556] line-clamp-2 mt-1 leading-relaxed">
                            {agent.objective || agent.description || 'No objective set yet.'}
                          </p>
                        </div>
                        {renderActiveBadge(agent)}
                      </div>

                      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 text-sm">
                        <div className="min-w-0">
                          <dt className="text-xs text-[#6E6556]">Voice</dt>
                          <dd className="text-[#17150F] truncate" title={agent.voice_id}>
                            {voiceLabel(agent.voice_provider, agent.voice_id)}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs text-[#6E6556]">Language</dt>
                          <dd className="text-[#17150F] truncate">{languageLabel(agent.primary_language)}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs text-[#6E6556]">Direction</dt>
                          <dd className="text-[#17150F]">
                            {agent.is_subagent
                              ? (agent.agent_role || 'Specialist').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()).replace(/_/g, ' ')
                              : agent.agent_mode === 'INBOUND'
                              ? 'Inbound'
                              : 'Outbound'}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs text-[#6E6556]">Model</dt>
                          <dd className="text-[#17150F] font-mono text-xs truncate leading-5">{agent.llm_model || 'gpt-4o-mini'}</dd>
                        </div>
                      </dl>

                      <div className="flex items-center justify-between gap-2 text-xs text-[#6E6556] pt-3 border-t border-[#E6DFD1]">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          {renderSyncBadge(agent.sync_status)}
                          {activity && <span>{activity}</span>}
                        </div>
                        {agent.bolna_agent_id && (
                          <button
                            type="button"
                            onClick={() => copyGatewayId(agent.bolna_agent_id!)}
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6E6556] hover:text-[#17150F] rounded-md px-1.5 py-0.5 hover:bg-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] max-w-[150px]"
                            aria-label={`Copy voice engine agent id ${agent.bolna_agent_id}`}
                            title={agent.bolna_agent_id}
                          >
                            <span className="truncate">{agent.bolna_agent_id.slice(0, 8)}</span>
                            {copiedId === agent.bolna_agent_id ? (
                              <Check className="w-3 h-3 text-[#138A4B] shrink-0" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3 h-3 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                      {agent.sync_status === 'FAILED' && agent.sync_error && (
                        <p className="text-xs text-[#A61F1F] line-clamp-2">
                          {/BOLNA_API_KEY|not configured|credentials/i.test(agent.sync_error)
                            ? 'Not provisioned: Voice engine credentials are not configured for this workspace.'
                            : agent.sync_error}
                        </p>
                      )}

                      {/* Sub-agents */}
                      {!agent.is_subagent && (
                        <div>
                          <button
                            type="button"
                            onClick={() => toggleExpand(agent.id)}
                            aria-expanded={Boolean(isExpanded)}
                            className="w-full flex items-center justify-between text-xs text-[#6E6556] hover:text-[#17150F] py-1 transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                          >
                            <span>
                              {subAgents.length > 0 ? `Sub-agents (${subAgents.length})` : 'Sub-agents'}
                            </span>
                            {loadingSubagents[agent.id] ? (
                              <RotateCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
                            ) : isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>

                          {isExpanded && (
                            <div className="mt-2 space-y-1.5">
                              {subAgents.length === 0 ? (
                                <p className="text-xs text-[#6E6556] py-1">
                                  None yet. Sub-agents inherit this agent&apos;s voice and language.
                                </p>
                              ) : (
                                <ul className="divide-y divide-[#E6DFD1] border border-[#E6DFD1] rounded-xl">
                                  {subAgents.map((sub) => (
                                    <li key={sub.id} className="px-3 py-2 flex items-center justify-between gap-2 text-sm">
                                      <Link
                                        href={`/dashboard/agents/${sub.id}`}
                                        className="text-[#17150F] hover:text-[#E65C00] truncate"
                                      >
                                        {sub.name}
                                      </Link>
                                      <span className="text-xs text-[#6E6556] shrink-0">
                                        {(sub.agent_role || '').toLowerCase().replace(/_/g, ' ')}
                                        {sub.sync_status ? `, ${syncStatusMeta(sub.sync_status).label.toLowerCase()}` : ''}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenAddSubAgent(agent)}
                                leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
                              >
                                Add sub-agent
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Card actions */}
                    <div className="px-5 py-3 border-t border-[#E6DFD1] flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link
                          href={`/dashboard/agents/${agent.id}`}
                          className="inline-flex items-center h-8 px-3 text-xs font-medium rounded-[10px] bg-[#0C0D11] text-[#FFFDF8] hover:bg-[#26231E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
                        >
                          Edit agent
                        </Link>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openTestCallModal(agent)}
                          leftIcon={<PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />}
                        >
                          Test call
                        </Button>
                        {agent.sync_status !== 'SYNCED' && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleSyncAgent(agent)}
                            loading={syncingAgentId === agent.id}
                          >
                            Sync to voice engine
                          </Button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleActive(agent)}
                          loading={togglingAgentId === agent.id}
                          leftIcon={
                            togglingAgentId !== agent.id ? (
                              active ? (
                                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              )
                            ) : undefined
                          }
                        >
                          {active ? 'Pause' : 'Activate'}
                        </Button>
                        <Tooltip content="Delete agent">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${agent.name}`}
                            onClick={() => handleDeleteAgent(agent.id, agent.name)}
                            className="px-2 hover:text-[#C62828]"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </Tooltip>
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="overflow-x-auto">
            <DataTable
              columns={tableColumns}
              data={filteredAgents}
              rowKey={(row) => row.id}
              emptyTitle="No agents found"
              emptyDescription="No agents match these filters."
            />
          </div>
        )}

        {/* Secondary tools: quiet, at the bottom */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#17150F]">Need help with prompts?</h2>
              <p className="text-sm text-[#6E6556] mt-1 leading-relaxed">
                Our team can write and tune Hindi, Hinglish and regional prompts, objection handling and call flow for you.
                Paid service.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setShowSupportRequestModal(true);
                setSupportRequestedSuccess(false);
              }}
              leftIcon={<Sparkles className="w-3.5 h-3.5" aria-hidden="true" />}
              className="shrink-0 self-start sm:self-center"
            >
              Request prompt support
            </Button>
          </Card>

          <Card padding="md">
            <button
              type="button"
              onClick={() => setShowWorkloadPlanner((v) => !v)}
              aria-expanded={showWorkloadPlanner}
              aria-controls="workload-planner"
              className="w-full flex items-start justify-between gap-4 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
            >
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[#17150F]">Plan a workload split</span>
                <span className="block text-sm text-[#6E6556] mt-1 leading-relaxed">
                  See how a batch of calls divides across agents. Billing counts each call once, however it is split.
                </span>
              </span>
              {showWorkloadPlanner ? (
                <ChevronDown className="w-4 h-4 text-[#6E6556] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#6E6556] shrink-0 mt-0.5" aria-hidden="true" />
              )}
            </button>
          </Card>
        </div>

        {showWorkloadPlanner && (
          <Card padding="lg" id="workload-planner">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField label="Calls to distribute" hint="Example batch size">
                <Input
                  type="number"
                  min={1}
                  max={10000}
                  value={distSimTotalCalls}
                  onChange={(e) => setDistSimTotalCalls(Math.max(1, parseInt(e.target.value, 10) || 1))}
                />
              </FormField>

              <div className="md:col-span-2">
                <p className="text-xs font-medium text-[#17150F] mb-1.5" id="workload-agents-label">
                  Agents ({distSimSelectedAgents.length} selected)
                </p>
                <div
                  className="flex flex-wrap gap-2 max-h-28 overflow-y-auto"
                  role="group"
                  aria-labelledby="workload-agents-label"
                >
                  {agents.length === 0 ? (
                    <p className="text-sm text-[#6E6556]">Create an agent to plan a split.</p>
                  ) : (
                    agents.map((ag) => {
                      const isSelected = distSimSelectedAgents.includes(ag.id);
                      return (
                        <button
                          key={ag.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            setDistSimSelectedAgents((prev) =>
                              isSelected ? prev.filter((id) => id !== ag.id) : [...prev, ag.id]
                            )
                          }
                          className={`px-3 py-1.5 text-xs rounded-full font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                            isSelected
                              ? 'bg-[#17150F] text-[#FFFDF8] border-[#17150F]'
                              : 'bg-[#FFFDF8] border-[#E6DFD1] text-[#17150F] hover:border-[#D6CCB9]'
                          }`}
                        >
                          {ag.name}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {distSimSelectedAgents.length > 0 && (
              <ul className="mt-5 pt-5 border-t border-[#E6DFD1] grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {distSimSelectedAgents.map((agId, idx) => {
                  const ag = agents.find((a) => a.id === agId);
                  const share = Math.floor(distSimTotalCalls / distSimSelectedAgents.length);
                  const remainder = distSimTotalCalls % distSimSelectedAgents.length;
                  const assigned = share + (idx < remainder ? 1 : 0);
                  return (
                    <li key={agId} className="min-w-0">
                      <div className="text-sm text-[#17150F] truncate">{ag?.name || 'Agent'}</div>
                      <div className="font-display text-2xl text-[#17150F] tabular-nums mt-0.5">{assigned}</div>
                      <div className="text-xs text-[#6E6556] tabular-nums">
                        calls, {((assigned / distSimTotalCalls) * 100).toFixed(0)}% of the batch
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-4 text-xs text-[#6E6556]">
              The queue also respects provider concurrency, your organisation&apos;s limits and duplicate protection.
            </p>
          </Card>
        )}

        {/* MODAL: ADD SUB-AGENT */}
        <Modal
          open={Boolean(subAgentModalOpen && targetMainAgent)}
          onClose={() => setSubAgentModalOpen(false)}
          size="md"
          title="Add a sub-agent"
          description={
            targetMainAgent
              ? `A specialist under ${targetMainAgent.name}. It inherits the voice, language and voice runner.`
              : undefined
          }
        >
          {targetMainAgent && (
            <form onSubmit={handleCreateSubAgent} className="space-y-4">
              <FormField label="Name" required>
                <Input
                  type="text"
                  required
                  value={subAgentForm.name}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Hindi inbound specialist"
                />
              </FormField>

              <FormField label="Role">
                <Select
                  value={subAgentForm.agentRole}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, agentRole: e.target.value }))}
                  options={[
                    { value: 'SPECIALIST', label: 'Domain specialist' },
                    { value: 'FOLLOW_UP', label: 'Follow-up and reschedule' },
                    { value: 'QUALIFIER', label: 'Fast lead qualifier' },
                    { value: 'SUPPORT', label: 'Tier 1 support and FAQ' },
                  ]}
                />
              </FormField>

              <FormField label="What it handles">
                <Input
                  type="text"
                  value={subAgentForm.description}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Specific role or handoff duty"
                />
              </FormField>

              <FormField label="Prompt override" hint="Optional. Leave empty to use the parent agent's prompt.">
                <Textarea
                  rows={3}
                  value={subAgentForm.customPrompt}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, customPrompt: e.target.value }))}
                  placeholder="Instructions specific to this sub-agent"
                />
              </FormField>

              <div className="pt-3 border-t border-[#E6DFD1] flex items-center justify-end gap-2.5">
                <Button type="button" variant="outline" size="sm" onClick={() => setSubAgentModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={creatingSubAgent}>
                  Create sub-agent
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* MODAL: TEST CALL */}
        <Modal
          open={Boolean(testModalOpen && selectedAgent)}
          onClose={() => setTestModalOpen(false)}
          size="sm"
          title="Place a test call"
          description={
            selectedAgent
              ? `${selectedAgent.name} will call this number through voice engine. Standard call charges apply.`
              : undefined
          }
        >
          {selectedAgent && (
            <form onSubmit={handleTestCall} className="space-y-4">
              {selectedAgent.sync_status !== 'SYNCED' && (
                <div className="px-3 py-2.5 rounded-xl bg-[#FDF6EA] border border-[#EFD9B4] text-[#8A5200] text-sm flex items-center justify-between gap-2">
                  <span>This agent isn&apos;t synced to voice engine yet. Placing a call will try to sync it first.</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleSyncAgent(selectedAgent)}
                    loading={syncingAgentId === selectedAgent.id}
                    className="shrink-0"
                  >
                    Sync now
                  </Button>
                </div>
              )}

              <FormField label="Phone number" required>
                <IndiaPhoneInput value={testPhone} onChange={(val) => setTestPhone(val)} required />
              </FormField>

              {testCallError &&
                (/BOLNA_API_KEY|not configured|credentials/i.test(testCallError) ? (
                  <div className="px-3 py-2.5 rounded-xl bg-[#FDF6EA] border border-[#EFD9B4] text-[#8A5200] text-sm" role="alert">
                    <p className="font-medium">Calling isn&apos;t connected</p>
                    <p className="text-xs mt-0.5">
                      Voice engine credentials are not configured for this workspace, so no call was placed.{' '}
                      <Link href="/dashboard/settings/integrations" className="text-[#E65C00] hover:underline">
                        Add a voice engine API key
                      </Link>
                      , then try again.
                    </p>
                    <p className="text-[11px] font-mono mt-1 opacity-80 break-words">{testCallError}</p>
                  </div>
                ) : (
                  <div
                    className="px-3 py-2.5 rounded-xl bg-[#FDF1F0] border border-[#F2C9C5] text-[#A61F1F] text-sm flex items-center justify-between gap-2"
                    role="alert"
                  >
                    <span className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="break-words">{testCallError}</span>
                    </span>
                    {testCallError.toLowerCase().includes('synchroniz') && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          await handleSyncAgent(selectedAgent);
                          setTestCallError(null);
                        }}
                        loading={syncingAgentId === selectedAgent.id}
                        className="shrink-0"
                      >
                        Sync now
                      </Button>
                    )}
                  </div>
                ))}

              {testCallResult && (
                <div className="px-3 py-2.5 rounded-xl bg-[#EEF7EF] border border-[#C7E8D0] text-[#0F7240] text-sm" role="status">
                  <p className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Call queued
                  </p>
                  <p className="font-mono text-[11px] text-[#6E6556] mt-0.5">
                    Execution {testCallResult.callRecordId || testCallResult.executionId || 'dispatched'}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-[#E6DFD1] flex items-center justify-end gap-2.5">
                <Button type="button" variant="outline" size="sm" onClick={() => setTestModalOpen(false)}>
                  Close
                </Button>
                <Button
                  type="submit"
                  variant="accent"
                  size="sm"
                  loading={testCalling}
                  disabled={!testPhone.trim()}
                  leftIcon={!testCalling ? <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
                >
                  {testCalling ? 'Dialling' : 'Place call'}
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* MODAL: MANAGED PROMPT SUPPORT */}
        <Modal
          open={showSupportRequestModal}
          onClose={() => setShowSupportRequestModal(false)}
          size="md"
          title="Managed prompt support"
          description="Our team configures and tests your agent's prompts with you."
        >
          {supportRequestedSuccess ? (
            <div className="text-center space-y-3 py-2">
              <Mail className="w-7 h-7 text-[#6E6556] mx-auto" aria-hidden="true" />
              <h3 className="font-display text-lg text-[#17150F]">Finish in your email app</h3>
              <p className="text-sm text-[#6E6556] leading-relaxed max-w-sm mx-auto">
                We opened a draft to support@indiacalling.ai. Send it and the team will reply to arrange a session. If
                nothing opened, write to that address directly.
              </p>
              <Button type="button" variant="primary" size="sm" onClick={() => setShowSupportRequestModal(false)}>
                Done
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-medium text-[#17150F]">What&apos;s included</span>
                  <span className="text-[#6E6556] tabular-nums">₹1,500 per configuration session</span>
                </div>
                <ul className="space-y-1 text-[#6E6556] list-disc pl-5">
                  <li>Prompt writing for your industry</li>
                  <li>Natural Hindi, Hinglish or English phrasing and objection handling</li>
                  <li>Opening line and call flow tuning</li>
                  <li>End-to-end latency and accuracy testing</li>
                </ul>
              </div>

              <FormField label="Which agent or use case needs help?">
                <Input
                  type="text"
                  placeholder="e.g. Inbound property enquiries, course admissions"
                  value={supportUseCase}
                  onChange={(e) => setSupportUseCase(e.target.value)}
                />
              </FormField>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E6DFD1]">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowSupportRequestModal(false)}>
                  Cancel
                </Button>
                <a
                  href={supportMailto}
                  onClick={() => setSupportRequestedSuccess(true)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-[10px] bg-[#0C0D11] text-[#FFFDF8] hover:bg-[#26231E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  Email the support team
                </a>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}
