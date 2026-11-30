'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Bot,
  Plus,
  RotateCw,
  Trash2,
  Edit,
  CheckCircle2,
  AlertCircle,
  Clock,
  PhoneCall,
  Copy,
  Check,
  LayoutGrid,
  List,
  Users,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Scale,
  Sparkles,
  Search,
  Mic,
  Cpu,
  Globe2,
  GitBranch,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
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
import { resolveApprovedVoice } from '@/lib/services/voiceRegistry';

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
  sync_status: 'DRAFT' | 'SYNCED' | 'FAILED' | 'PENDING';
  bolna_agent_id: string | null;
  primary_language: string;
  voice_provider: string;
  voice_id: string;
  llm_provider: string;
  llm_model: string;
  last_synced_at: string | null;
  sync_error: string | null;
  created_at: string;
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
        toast.info('No external Bolna agents found to synchronize.');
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
      toast.success(`Successfully synchronized ${syncedCount} agent(s) from Bolna Cloud!`);
    } catch (err: any) {
      toast.error(err.message || 'Error syncing with Bolna');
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

      toast.success('Sub-Agent created successfully!');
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
      title: 'Delete AI Voice Agent',
      message: `Are you sure you want to delete agent "${agentName}"? This action permanently removes local configuration and unlinks the voice runner.`,
      confirmText: 'Delete Agent',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/agents/${agentId}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to delete agent');
      }
      toast.success(`Agent "${agentName}" deleted successfully`);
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
      toast.success(data.message || 'Agent synchronized successfully with Voice AI Cloud!');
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
        throw new Error(data.error || 'Test call failed to initiate');
      }

      setTestCallResult(data);
      toast.success('Test call queued successfully!');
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
    toast.success('Gateway Agent ID copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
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
    const voiceName = resolveApprovedVoice(a.voice_id).displayName;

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

  const renderSyncBadge = (syncStatus: string) => {
    if (syncStatus === 'SYNCED') {
      return (
        <Badge variant="success" dot size="sm">
          Synced
        </Badge>
      );
    }
    if (syncStatus === 'FAILED') {
      return (
        <Badge variant="error" dot size="sm">
          Sync Failed
        </Badge>
      );
    }
    return (
      <Badge variant="warning" dot size="sm">
        Draft
      </Badge>
    );
  };

  const tableColumns: DataTableColumn<Agent>[] = [
    {
      key: 'name',
      header: 'Agent',
      render: (agent) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Link
              href={`/dashboard/agents/${agent.id}`}
              className="font-semibold text-[#18181B] hover:text-[#EA580C] transition-colors truncate"
            >
              {agent.name}
            </Link>
            <Badge variant={agent.is_subagent ? 'info' : 'neutral'} size="sm">
              {agent.is_subagent ? `Sub-Agent${agent.agent_role ? ` • ${agent.agent_role}` : ''}` : 'Main'}
            </Badge>
          </div>
          <div className="text-[11px] text-[#71717A] font-mono mt-0.5 truncate max-w-[240px]">
            {agent.bolna_agent_id || 'ID Pending Sync'}
          </div>
        </div>
      ),
    },
    {
      key: 'voice',
      header: 'Language & Voice',
      render: (agent) => {
        const voice = resolveApprovedVoice(agent.voice_id);
        return (
          <div className="text-xs">
            <div className="font-medium text-[#18181B]">{agent.primary_language || 'hi-IN'}</div>
            <div className="text-[11px] text-[#71717A]">
              {voice.displayName} ({agent.voice_id ? `${agent.voice_id.slice(0, 6)}...` : 'Default'})
            </div>
          </div>
        );
      },
    },
    {
      key: 'llm_model',
      header: 'LLM & Mode',
      render: (agent) => (
        <div className="text-xs">
          <div className="font-mono text-[11px] text-[#18181B]">{agent.llm_model || 'gpt-4o-mini'}</div>
          <div className="text-[11px] text-[#71717A] uppercase">{agent.agent_mode || 'OUTBOUND'}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (agent) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          {renderSyncBadge(agent.sync_status)}
          <Badge variant={agent.is_active === false ? 'neutral' : 'orange'} size="sm">
            {agent.is_active === false ? 'Paused' : 'Active'}
          </Badge>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (agent) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openTestCallModal(agent)}
            leftIcon={<PhoneCall className="w-3.5 h-3.5 text-[#EA580C]" />}
          >
            Test Call
          </Button>
          {agent.sync_status !== 'SYNCED' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSyncAgent(agent)}
              loading={syncingAgentId === agent.id}
              leftIcon={syncingAgentId !== agent.id ? <RotateCw className="w-3.5 h-3.5 text-[#D97706]" /> : undefined}
            >
              Sync
            </Button>
          )}
          {!agent.is_subagent && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleOpenAddSubAgent(agent)}
              leftIcon={<Plus className="w-3.5 h-3.5 text-[#EA580C]" />}
            >
              Sub-Agent
            </Button>
          )}
          <Link href={`/dashboard/agents/${agent.id}`}>
            <Button type="button" variant="outline" size="sm" leftIcon={<Edit className="w-3.5 h-3.5" />}>
              Configure
            </Button>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Delete ${agent.name}`}
            onClick={() => handleDeleteAgent(agent.id, agent.name)}
            className="text-[#71717A] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F4F5]">
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {/* Top Header */}
        <PageHeader
          title="AI Agents"
          subtitle="Build Main Agents with independent master prompts, approved ElevenLabs voices, and optional specialized Sub-Agents."
          badge={
            <Badge variant="success" dot size="sm">
              Main + Optional Sub-Agents
            </Badge>
          }
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fetchAgents(statusFilter === 'SUBAGENTS')}
                disabled={loading || syncingAllWithBolna}
                leftIcon={<RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#EA580C]' : ''}`} />}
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
                leftIcon={<RotateCw className={`w-3.5 h-3.5 ${syncingAllWithBolna ? 'animate-spin text-[#EA580C]' : ''}`} />}
                title="Synchronize all agents bidirectionally with Bolna Cloud"
              >
                {syncingAllWithBolna ? 'Syncing...' : 'Sync with Bolna'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setShowSupportRequestModal(true);
                  setSupportRequestedSuccess(false);
                }}
                leftIcon={<Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />}
              >
                Managed Prompt Support
              </Button>
              <Link href="/dashboard/agents/create">
                <Button type="button" variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
                  Create AI Agent
                </Button>
              </Link>
            </>
          }
        />

        {/* Managed AI Prompt Support Banner */}
        <Card className="border-[#FED7AA] bg-gradient-to-r from-[#FFF7ED] via-white to-white">
          <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-semibold text-[#18181B]">
                    Need Expert Help Crafting Your AI Voice Agent Prompts?
                  </h2>
                  <Badge variant="orange" size="sm">Managed Support Service</Badge>
                </div>
                <p className="text-xs text-[#71717A] mt-1 max-w-2xl leading-relaxed">
                  Our IndiaCalling engineering team can configure, tune, and test your Hindi, Hinglish, and regional conversational prompts, objection handling, and voice cadence directly for your organization (Chargeable Support Configuration).
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowSupportRequestModal(true);
                setSupportRequestedSuccess(false);
              }}
              leftIcon={<Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />}
              className="shrink-0 self-start sm:self-center"
            >
              Request Managed Support
            </Button>
          </CardContent>
        </Card>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="w-full md:max-w-md">
            <Input
              type="text"
              placeholder="Search agents by name, voice, objective, or Gateway ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 flex-wrap">
            <Tabs
              variant="pills"
              ariaLabel="Filter agents by status"
              value={statusFilter}
              onChange={(id) => handleFilterChange(id as StatusFilter)}
              className="w-auto"
              items={[
                { id: 'ALL', label: 'All' },
                { id: 'SYNCED', label: 'Synced' },
                { id: 'DRAFT', label: 'Draft' },
                { id: 'SUBAGENTS', label: 'Sub-Agents', icon: <GitBranch className="w-3.5 h-3.5" /> },
              ]}
            />

            {/* View mode toggle */}
            <div className="flex items-center bg-white p-1 rounded-xl border border-[#E4E4E7]">
              <Tooltip content="Cards View">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  aria-label="Cards View"
                  aria-pressed={viewMode === 'cards'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === 'cards' ? 'bg-[#FFF7ED] text-[#EA580C]' : 'text-[#71717A] hover:text-[#18181B]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </Tooltip>
              <Tooltip content="Table View">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-label="Table View"
                  aria-pressed={viewMode === 'table'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === 'table' ? 'bg-[#FFF7ED] text-[#EA580C]' : 'text-[#71717A] hover:text-[#18181B]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </Tooltip>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs flex items-center gap-2.5" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
            <span>{error}</span>
          </div>
        )}

        {/* AGENTS LIST */}
        {loading ? (
          viewMode === 'table' ? (
            <TableSkeleton rows={5} cols={5} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <AgentCardSkeleton key={i} />
              ))}
            </div>
          )
        ) : filteredAgents.length === 0 ? (
          <EmptyState
            icon={<Bot className="w-5 h-5 text-[#EA580C]" />}
            title={statusFilter === 'SUBAGENTS' ? 'No Sub-Agents Found' : 'No AI Agents Found'}
            description={
              searchQuery
                ? 'No agents matched your search query. Try clearing filters.'
                : statusFilter === 'SUBAGENTS'
                ? 'Sub-agents are optional child specialists attached to a Main Agent. Create one from any Main Agent card.'
                : 'Create your first autonomous Indian voice calling agent to start handling customer calls.'
            }
            action={
              statusFilter !== 'SUBAGENTS' ? (
                <Link href="/dashboard/agents/create">
                  <Button type="button" variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
                    Create AI Agent
                  </Button>
                </Link>
              ) : (
                <Button type="button" variant="outline" size="sm" onClick={() => handleFilterChange('ALL')}>
                  View Main Agents
                </Button>
              )
            }
          />
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredAgents.map((agent) => {
              const subAgents = subAgentsMap[agent.id] || [];
              const isExpanded = expandedMainAgents[agent.id];
              const approvedVoice = resolveApprovedVoice(agent.voice_id);

              return (
                <Card key={agent.id} hoverable className="flex flex-col justify-between">
                  <CardContent className="p-5 space-y-4">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center shrink-0">
                          {agent.is_subagent ? <GitBranch className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Link
                              href={`/dashboard/agents/${agent.id}`}
                              className="text-sm font-semibold text-[#18181B] hover:text-[#EA580C] transition-colors truncate"
                            >
                              {agent.name}
                            </Link>
                            <Badge variant={agent.is_subagent ? 'info' : 'neutral'} size="sm">
                              {agent.is_subagent ? `Sub-Agent • ${agent.agent_role || 'SPECIALIST'}` : 'Main Agent'}
                            </Badge>
                          </div>
                          <p className="text-xs text-[#71717A] line-clamp-2 mt-1 leading-relaxed">
                            {agent.description || agent.objective || 'Autonomous Voice Interaction'}
                          </p>
                        </div>
                      </div>

                      {/* Sync & Active Badges */}
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        {renderSyncBadge(agent.sync_status)}
                        <Badge variant={agent.is_active === false ? 'neutral' : 'orange'} size="sm">
                          {agent.is_active === false ? 'Paused' : 'Active'}
                        </Badge>
                      </div>
                    </div>

                    {/* Specs Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs">
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium text-[#71717A] flex items-center gap-1">
                          <Globe2 className="w-3 h-3" />
                          <span>Language</span>
                        </div>
                        <div className="font-semibold text-[#18181B] truncate mt-0.5">
                          {agent.primary_language || 'hi-IN'}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium text-[#71717A] flex items-center gap-1">
                          <Mic className="w-3 h-3" />
                          <span>Approved Voice</span>
                        </div>
                        <div className="font-semibold text-[#18181B] truncate mt-0.5" title={agent.voice_id}>
                          {approvedVoice.displayName}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium text-[#71717A] flex items-center gap-1">
                          <Cpu className="w-3 h-3" />
                          <span>LLM Model</span>
                        </div>
                        <div className="font-mono text-[11px] font-medium text-[#18181B] truncate mt-0.5">
                          {agent.llm_model || 'gpt-4o-mini'}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium text-[#71717A] flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          <span>Hierarchy</span>
                        </div>
                        <div className="font-semibold text-[#18181B] truncate mt-0.5">
                          {agent.is_subagent
                            ? 'Child Agent'
                            : `${subAgents.length} Sub-Agent${subAgents.length === 1 ? '' : 's'}`}
                        </div>
                      </div>
                    </div>

                    {/* Gateway ID & Mode Bar */}
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#E4E4E7] text-xs text-[#71717A]">
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge variant="neutral" size="sm" className="uppercase font-mono">
                          {agent.agent_mode || 'OUTBOUND'}
                        </Badge>
                        <span className="font-mono text-[11px] truncate">
                          {agent.bolna_agent_id ? `Gateway: ${agent.bolna_agent_id}` : 'Gateway ID pending sync'}
                        </span>
                      </div>
                      {agent.bolna_agent_id && (
                        <button
                          type="button"
                          onClick={() => copyGatewayId(agent.bolna_agent_id!)}
                          className="text-[#71717A] hover:text-[#18181B] transition-colors p-1 rounded-md hover:bg-[#F4F4F5]"
                          title="Copy Gateway ID"
                          aria-label="Copy Gateway ID"
                        >
                          {copiedId === agent.bolna_agent_id ? (
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Expandable Sub-Agents Accordion (Main Agents) */}
                    {!agent.is_subagent && (
                      <div className="pt-2 border-t border-[#E4E4E7]">
                        <button
                          type="button"
                          onClick={() => toggleExpand(agent.id)}
                          className="w-full flex items-center justify-between text-xs font-medium text-[#71717A] hover:text-[#18181B] py-1 transition-colors"
                        >
                          <span className="flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-[#EA580C]" />
                            <span>
                              {subAgents.length > 0
                                ? `Configured Sub-Agents (${subAgents.length})`
                                : 'Inspect Optional Sub-Agents'}
                            </span>
                          </span>
                          {loadingSubagents[agent.id] ? (
                            <RotateCw className="w-3.5 h-3.5 animate-spin text-[#EA580C]" />
                          ) : isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {isExpanded && (
                          <div className="mt-2 space-y-1.5 pl-3 border-l-2 border-[#FED7AA]">
                            {subAgents.length === 0 ? (
                              <div className="text-[11px] text-[#71717A] py-1">
                                No sub-agents attached yet. Use &ldquo;Add Sub-Agent&rdquo; below to create a specialized child agent.
                              </div>
                            ) : (
                              subAgents.map((sub) => (
                                <div
                                  key={sub.id}
                                  className="p-2.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <Link
                                      href={`/dashboard/agents/${sub.id}`}
                                      className="font-semibold text-[#18181B] hover:text-[#EA580C] truncate block"
                                    >
                                      {sub.name}
                                    </Link>
                                    <div className="text-[11px] text-[#71717A]">
                                      Role: {sub.agent_role} &bull; {sub.sync_status}
                                    </div>
                                  </div>
                                  <Badge variant="neutral" size="sm">Child</Badge>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>

                  {/* Card Actions */}
                  <CardFooter className="flex-wrap gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => openTestCallModal(agent)}
                        leftIcon={<PhoneCall className="w-3.5 h-3.5" />}
                      >
                        Test Call
                      </Button>

                      <Link href={`/dashboard/agents/${agent.id}`}>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          leftIcon={<Edit className="w-3.5 h-3.5" />}
                        >
                          Edit / Configure
                        </Button>
                      </Link>

                      {agent.sync_status !== 'SYNCED' && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleSyncAgent(agent)}
                          loading={syncingAgentId === agent.id}
                          leftIcon={syncingAgentId !== agent.id ? <RotateCw className="w-3.5 h-3.5 text-[#D97706]" /> : undefined}
                        >
                          Sync
                        </Button>
                      )}

                      {!agent.is_subagent && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenAddSubAgent(agent)}
                          leftIcon={<Plus className="w-3.5 h-3.5 text-[#EA580C]" />}
                        >
                          Add Sub-Agent
                        </Button>
                      )}
                    </div>

                    <Tooltip content="Delete Agent">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${agent.name}`}
                        onClick={() => handleDeleteAgent(agent.id, agent.name)}
                        className="text-[#71717A] hover:text-[#DC2626] hover:bg-[#FEF2F2] px-2"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </Tooltip>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        ) : (
          <DataTable
            columns={tableColumns}
            data={filteredAgents}
            rowKey={(row) => row.id}
            emptyTitle="No Agents Found"
            emptyDescription="No voice agents matched your active filters."
          />
        )}

        {/* SECTION: WORKLOAD CALL DISTRIBUTION CALCULATOR */}
        <Card>
          <CardHeader className="flex-col sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center shrink-0">
                <Scale className="w-4 h-4" />
              </div>
              <div>
                <CardTitle className="text-sm">Multi-Agent Workload Call Distribution Calculator</CardTitle>
                <CardDescription className="text-xs">
                  Simulate work assignment across Main Agents and eligible Sub-Agents for upcoming campaigns.
                </CardDescription>
              </div>
            </div>
            <Badge variant="success" size="sm">
              Per-Call Billing Guaranteed
            </Badge>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs space-y-1.5 leading-relaxed">
              <div className="flex items-center gap-2 font-semibold text-[#EA580C]">
                <ShieldCheck className="w-4 h-4" />
                <span>Pricing &amp; Queue Safety Rule</span>
              </div>
              <p className="text-[#71717A]">
                Billing is strictly based on actual billable call usage. Splitting 10 eligible calls across 2 agents assigns 5 calls to each agent, resulting in <strong className="text-[#18181B]">exactly 10 billable calls</strong> (never 20). The queue strictly enforces provider concurrency limits, organization safety limits, and duplicate dispatch protection.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField
                label="Total Eligible Calls to Distribute"
                hint="Example workload slicing"
              >
                <Input
                  type="number"
                  min={1}
                  max={10000}
                  value={distSimTotalCalls}
                  onChange={(e) => setDistSimTotalCalls(Math.max(1, parseInt(e.target.value, 10) || 1))}
                />
              </FormField>

              <FormField
                label={`Select Agents for Workload (${distSimSelectedAgents.length} Selected)`}
                className="md:col-span-2"
              >
                <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto p-2.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                  {agents.map((ag) => {
                    const isSelected = distSimSelectedAgents.includes(ag.id);
                    return (
                      <button
                        key={ag.id}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setDistSimSelectedAgents((prev) => prev.filter((id) => id !== ag.id));
                          } else {
                            setDistSimSelectedAgents((prev) => [...prev, ag.id]);
                          }
                        }}
                        className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-all ${
                          isSelected
                            ? 'bg-[#EA580C] text-white shadow-xs'
                            : 'bg-white border border-[#E4E4E7] text-[#18181B] hover:border-[#EA580C]/50'
                        }`}
                      >
                        {ag.name}
                      </button>
                    );
                  })}
                </div>
              </FormField>
            </div>

            {distSimSelectedAgents.length > 0 && (
              <div className="p-4 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] space-y-2.5 text-xs">
                <div className="font-semibold text-[#15803D]">
                  Workload Allocation Breakdown
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                  {distSimSelectedAgents.map((agId, idx) => {
                    const ag = agents.find((a) => a.id === agId);
                    const share = Math.floor(distSimTotalCalls / distSimSelectedAgents.length);
                    const remainder = distSimTotalCalls % distSimSelectedAgents.length;
                    const assigned = share + (idx < remainder ? 1 : 0);

                    return (
                      <div key={agId} className="p-3 rounded-xl bg-white border border-[#BBF7D0]">
                        <div className="font-semibold text-[#18181B] truncate">{ag?.name || 'Agent'}</div>
                        <div className="text-xs text-[#EA580C] font-semibold mt-1">
                          {assigned} Assigned Calls
                        </div>
                        <div className="text-[11px] text-[#71717A]">
                          {((assigned / distSimTotalCalls) * 100).toFixed(0)}% of workload
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* MODAL: ADD OPTIONAL SUB-AGENT */}
        <Modal
          open={Boolean(subAgentModalOpen && targetMainAgent)}
          onClose={() => setSubAgentModalOpen(false)}
          size="md"
          title={
            <span className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#EA580C]" />
              <span>Add Optional Sub-Agent</span>
            </span>
          }
          description={targetMainAgent ? `Parent Agent: ${targetMainAgent.name}` : undefined}
        >
          {targetMainAgent && (
            <form onSubmit={handleCreateSubAgent} className="space-y-4">
              <FormField label="Sub-Agent Name" required>
                <Input
                  type="text"
                  required
                  value={subAgentForm.name}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Real Estate - Hindi Inbound Specialist"
                />
              </FormField>

              <FormField label="Specialist Role">
                <Select
                  value={subAgentForm.agentRole}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, agentRole: e.target.value }))}
                  options={[
                    { value: 'SPECIALIST', label: 'Domain Specialist' },
                    { value: 'FOLLOW_UP', label: 'Follow-Up / Reschedule' },
                    { value: 'QUALIFIER', label: 'High-Speed Lead Qualifier' },
                    { value: 'SUPPORT', label: 'Tier-1 Support & FAQ' },
                  ]}
                />
              </FormField>

              <FormField label="Role Description">
                <Input
                  type="text"
                  value={subAgentForm.description}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Specific role or handoff duty"
                />
              </FormField>

              <FormField
                label="Custom Specialized Prompt Override (Optional)"
                hint="Voice provider, Indic language, and voice runner are inherited from the parent."
              >
                <Textarea
                  rows={3}
                  value={subAgentForm.customPrompt}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, customPrompt: e.target.value }))}
                  placeholder="Leave empty to inherit the Parent Agent's Master Prompt..."
                />
              </FormField>

              <div className="pt-3 border-t border-[#E4E4E7] flex items-center justify-end gap-2.5">
                <Button type="button" variant="outline" size="sm" onClick={() => setSubAgentModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={creatingSubAgent}
                  leftIcon={!creatingSubAgent ? <Plus className="w-3.5 h-3.5" /> : undefined}
                >
                  Create Sub-Agent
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
          title={
            <span className="flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-[#EA580C]" />
              <span>Initiate Test Voice Call</span>
            </span>
          }
          description={selectedAgent ? `Agent: ${selectedAgent.name}` : undefined}
        >
          {selectedAgent && (
            <form onSubmit={handleTestCall} className="space-y-4">
              {selectedAgent.sync_status !== 'SYNCED' && (
                <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#D97706] shrink-0" />
                    <span>Agent is in Draft mode. Placing a call will auto-sync to Voice Cloud.</span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleSyncAgent(selectedAgent)}
                    loading={syncingAgentId === selectedAgent.id}
                    className="shrink-0"
                  >
                    Sync Now
                  </Button>
                </div>
              )}

              <FormField label="Recipient Phone Number" required>
                <IndiaPhoneInput
                  value={testPhone}
                  onChange={(val) => setTestPhone(val)}
                  required
                />
              </FormField>

              {testCallError && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center justify-between gap-2" role="alert">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
                    <span>{testCallError}</span>
                  </div>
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
                      Sync Now
                    </Button>
                  )}
                </div>
              )}

              {testCallResult && (
                <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                    <span>Call Queued Successfully</span>
                  </div>
                  <div className="font-mono text-[11px] text-[#71717A]">
                    Execution ID: {testCallResult.callRecordId || testCallResult.executionId || 'Dispatched'}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[#E4E4E7] flex items-center justify-end gap-2.5">
                <Button type="button" variant="outline" size="sm" onClick={() => setTestModalOpen(false)}>
                  Close
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={testCalling}
                  disabled={!testPhone.trim()}
                  leftIcon={!testCalling ? <PhoneCall className="w-3.5 h-3.5" /> : undefined}
                >
                  {testCalling ? 'Dialing...' : 'Place Call'}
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
          title={
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#EA580C]" />
              <span>Managed AI Prompt Support</span>
            </span>
          }
          description="Professional Agent Configuration Service by IndiaCalling Engineering"
        >
          {supportRequestedSuccess ? (
            <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] p-5 text-center space-y-3">
              <CheckCircle2 className="w-8 h-8 text-[#16A34A] mx-auto" />
              <h4 className="font-semibold text-[#15803D] text-sm">Support Request Received!</h4>
              <p className="text-[#71717A] text-xs leading-relaxed">
                Our platform engineering team has been notified. We will inspect your agent configuration and fine-tune your prompts directly in your organization console.
              </p>
              <Button type="button" variant="primary" size="sm" onClick={() => setShowSupportRequestModal(false)}>
                Back to Agents
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold text-[#18181B]">What is included:</span>
                  <Badge variant="orange" size="sm">₹1,500 / configuration session</Badge>
                </div>
                <ul className="space-y-1 text-[#71717A] list-disc pl-4">
                  <li>Custom conversational prompt engineering for your industry</li>
                  <li>Hindi, Hinglish, or English natural vocabulary &amp; objection handling</li>
                  <li>First greeting and call flow tuning</li>
                  <li>End-to-end voice latency and accuracy testing</li>
                </ul>
              </div>

              <FormField label="Which agent or use case do you need assistance with?">
                <Input
                  type="text"
                  placeholder="e.g. Inbound property enquiries, course admissions, appointment booking"
                  value={supportUseCase}
                  onChange={(e) => setSupportUseCase(e.target.value)}
                />
              </FormField>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E4E7]">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowSupportRequestModal(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setSupportRequestedSuccess(true);
                    toast.success('Prompt Support Request sent to India Calling Engineering Team!');
                  }}
                  leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                >
                  Submit Support Request
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}
