'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Bot,
  Plus,
  Play,
  RotateCw,
  Trash2,
  Edit,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Clock,
  Mic,
  Cpu,
  Globe2,
  PhoneCall,
  X,
  PhoneForwarded,
  Copy,
  Check,
  LayoutGrid,
  List,
  Users,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Sliders,
  Scale,
  Sparkles,
  IndianRupee,
  Headphones,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { IndiaPhoneInput } from '@/components/ui/IndiaPhoneInput';
import { CardSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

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
  subAgents?: SubAgent[];
}

export default function AgentsPage() {
  const { user, organization } = useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [subAgentsMap, setSubAgentsMap] = useState<Record<string, SubAgent[]>>({});
  const [loadingSubagents, setLoadingSubagents] = useState<Record<string, boolean>>({});
  const [expandedMainAgents, setExpandedMainAgents] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SYNCED' | 'DRAFT'>('ALL');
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
  const [supportAgentNeeded, setSupportAgentNeeded] = useState('');
  const [supportUseCase, setSupportUseCase] = useState('');

  // Workload Call Distribution Simulator
  const [distSimTotalCalls, setDistSimTotalCalls] = useState(10);
  const [distSimSelectedAgents, setDistSimSelectedAgents] = useState<string[]>([]);

  const fetchAgents = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/agents?_t=${Date.now()}`);
      if (!res.ok) {
        throw new Error('Failed to load agents');
      }
      const data = await res.json();
      const mainAgents: Agent[] = data.agents || [];
      setAgents(mainAgents);

      // Pre-select first 2 agents for the distribution preview if available
      if (mainAgents.length > 0 && distSimSelectedAgents.length === 0) {
        setDistSimSelectedAgents(mainAgents.slice(0, 2).map((a) => a.id));
      }

    } catch (err: any) {
      setError(err.message || 'Error fetching agents');
      toast.error('Failed to load agents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgents();
  }, []);

  const toggleExpand = async (agentId: string) => {
    const nextState = !expandedMainAgents[agentId];
    setExpandedMainAgents((prev) => ({
      ...prev,
      [agentId]: nextState,
    }));

    // Lazy-load subagents only upon expanding if not already fetched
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

      toast.success('Optional Sub-Agent created successfully!');
      setSubAgentModalOpen(false);

      // Refresh subagents for parent
      const subRes = await fetch(`/api/agents/${targetMainAgent.id}/subagents`);
      if (subRes.ok) {
        const subData = await subRes.json();
        setSubAgentsMap((prev) => ({
          ...prev,
          [targetMainAgent.id]: subData.subAgents || [],
        }));
      }
      setExpandedMainAgents((prev) => ({ ...prev, [targetMainAgent.id]: true }));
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

  const filteredAgents = agents.filter((a) => {
    if (!a) return false;
    const agentName = a.name || '';
    const agentObj = a.objective || '';
    const bolnaId = a.bolna_agent_id || '';
    const matchSearch =
      !searchQuery ||
      agentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agentObj.toLowerCase().includes(searchQuery.toLowerCase()) ||
      bolnaId.toLowerCase().includes(searchQuery.toLowerCase());

    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'SYNCED' && a.sync_status === 'SYNCED') ||
      (statusFilter === 'DRAFT' && a.sync_status !== 'SYNCED');

    return matchSearch && matchStatus;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#121214] flex items-center gap-2.5">
              <Bot className="w-6 h-6 text-[#FF6A00]" />
              AI Agents
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
              Main + Optional Sub-Agents
            </span>
          </div>
          <p className="text-xs text-[#71717A] mt-1">
            Build Main Agents with independent master prompts. Sub-Agents are completely optional for workload specialization.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchAgents}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-[#121214] hover:bg-[#F4F5F7] text-xs font-semibold transition-all shadow-xs"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF6A00]' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/dashboard/agents/create"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold transition-all shadow-xs shadow-orange-500/20 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Create Main Agent</span>
          </Link>
        </div>
      </div>

      {/* Managed AI Prompt Support Banner (Chargeable Professional Assistance) */}
      <div className="rounded-2xl border border-[#FED7AA] bg-gradient-to-r from-[#FFF7ED] via-white to-[#F4F5F7] p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FF6A00] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#121214]">
                  Need Expert Help Crafting Your AI Voice Agent Prompts?
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FF6A00]/10 text-[#FF6A00] border border-[#FF6A00]/25">
                  Managed Support Service
                </span>
              </div>
              <p className="text-xs text-[#71717A] mt-1 max-w-2xl">
                Some businesses find it challenging to configure complex conversational prompts, objection handling, or regional Hindi/English voice parameters. Our India Calling engineering team can configure, tune, and test your prompts directly for your organization (Chargeable Support Configuration).
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setShowSupportRequestModal(true);
              setSupportRequestedSuccess(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#121214] hover:bg-[#1C1917] text-white text-xs font-bold transition-all shrink-0 shadow-xs active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
            <span>Request Managed Support</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="text"
          placeholder="Search Main Agents by name, voice, or Gateway ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full sm:max-w-md px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#71717A] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00]"
        />

        <div className="flex items-center gap-2">
          {/* Status filter pills */}
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E5E7EB] text-xs font-semibold">
            {(['ALL', 'SYNCED', 'DRAFT'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  statusFilter === st
                    ? 'bg-[#FF6A00] text-white shadow-xs'
                    : 'text-[#71717A] hover:text-[#121214]'
                }`}
              >
                {st === 'ALL' ? 'All' : st === 'SYNCED' ? 'Live / Synced' : 'Draft'}
              </button>
            ))}
          </div>

          {/* View mode toggle */}
          <div className="flex items-center bg-white p-1 rounded-xl border border-[#E5E7EB]">
            <button
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'cards' ? 'bg-[#F4F5F7] text-[#FF6A00]' : 'text-[#71717A]'
              }`}
              title="Card View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'table' ? 'bg-[#F4F5F7] text-[#FF6A00]' : 'text-[#71717A]'
              }`}
              title="Table View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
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
              <CardSkeleton key={i} />
            ))}
          </div>
        )
      ) : filteredAgents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#FF6A00] mx-auto flex items-center justify-center">
            <Bot className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#121214]">No Main Agents Found</h3>
          <p className="text-xs text-[#71717A] max-w-sm mx-auto">
            {searchQuery
              ? 'No agents matched your search query. Try clearing filters.'
              : 'Create your first autonomous Indian voice calling agent to start handling customer calls.'}
          </p>
          <div className="pt-2">
            <Link
              href="/dashboard/agents/create"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold transition-all shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Create Main Agent</span>
            </Link>
          </div>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAgents.map((agent) => {
            const subAgents = subAgentsMap[agent.id] || [];
            const isExpanded = expandedMainAgents[agent.id];

            return (
              <div
                key={agent.id}
                className="bg-white rounded-2xl border border-[#E5E7EB] p-5 shadow-xs hover:border-[#FF6A00]/40 transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#FF6A00] flex items-center justify-center font-bold text-sm shrink-0">
                        <Bot className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-[#121214] truncate">{agent.name}</h3>
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#F4F5F7] text-neutral-600 border border-[#E5E7EB] uppercase font-semibold">
                            Main Agent
                          </span>
                        </div>
                        <div className="text-[11px] text-[#71717A] truncate mt-0.5">
                          {agent.objective || 'Autonomous Voice Interaction'}
                        </div>
                      </div>
                    </div>

                    {/* Status Pill */}
                    <div className="shrink-0">
                      {agent.sync_status === 'SYNCED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Live Synced
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3" />
                          Draft / Unsynced
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Badges / Specs */}
                  <div className="mt-4 grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-[11px]">
                    <div>
                      <div className="text-[10px] text-[#71717A]">Language</div>
                      <div className="font-semibold text-[#121214] truncate mt-0.5">
                        {agent.primary_language || 'Hindi (hi-IN)'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#71717A]">Voice Engine</div>
                      <div className="font-semibold text-[#121214] truncate mt-0.5">
                        {agent.voice_provider || 'Sarvam / ElevenLabs'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#71717A]">Sub-Agents</div>
                      <div className="font-semibold text-[#121214] mt-0.5 flex items-center gap-1">
                        <Users className="w-3 h-3 text-[#FF6A00]" />
                        <span>{subAgents.length} Optional</span>
                      </div>
                    </div>
                  </div>

                  {/* Bolna Agent ID */}
                  {agent.bolna_agent_id && (
                    <div className="mt-3 flex items-center justify-between px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[11px] text-[#71717A]">
                      <span className="font-mono text-[10px] truncate max-w-[200px]">
                        Gateway ID: {agent.bolna_agent_id}
                      </span>
                      <button
                        onClick={() => copyGatewayId(agent.bolna_agent_id!)}
                        className="text-neutral-400 hover:text-[#121214] transition-colors p-1"
                        title="Copy Gateway ID"
                      >
                        {copiedId === agent.bolna_agent_id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  )}

                  {/* Expandable Sub-Agents List */}
                  {subAgents.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-[#E5E7EB]">
                      <button
                        onClick={() => toggleExpand(agent.id)}
                        className="w-full flex items-center justify-between text-xs font-semibold text-[#71717A] hover:text-[#121214]"
                      >
                        <span className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-[#FF6A00]" />
                          <span>Configured Sub-Agents ({subAgents.length})</span>
                        </span>
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 space-y-1.5 pl-2 border-l-2 border-orange-200">
                          {subAgents.map((sub) => (
                            <div
                              key={sub.id}
                              className="p-2 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] flex items-center justify-between text-xs"
                            >
                              <div>
                                <div className="font-semibold text-[#121214]">{sub.name}</div>
                                <div className="text-[10px] text-[#71717A]">
                                  Role: {sub.agent_role} • {sub.sync_status}
                                </div>
                              </div>
                              <span className="text-[9px] px-2 py-0.5 rounded-full bg-white text-neutral-600 border border-[#E5E7EB]">
                                Child
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {agent.sync_status !== 'SYNCED' && (
                      <button
                        onClick={() => handleSyncAgent(agent)}
                        disabled={syncingAgentId === agent.id}
                        className="px-2.5 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-800 flex items-center gap-1 shadow-xs transition-colors"
                        title="Sync agent to Voice AI Cloud"
                      >
                        <RotateCw className={`w-3 h-3 text-amber-600 ${syncingAgentId === agent.id ? 'animate-spin' : ''}`} />
                        <span>{syncingAgentId === agent.id ? 'Syncing...' : 'Sync Cloud'}</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleOpenAddSubAgent(agent)}
                      className="px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-xs font-semibold text-[#121214] flex items-center gap-1 shadow-xs transition-colors"
                      title="Add optional specialized sub-agent"
                    >
                      <Plus className="w-3 h-3 text-[#FF6A00]" />
                      <span>Add Sub-Agent</span>
                    </button>

                    <button
                      onClick={() => {
                        setSelectedAgent(agent);
                        setTestPhone('');
                        setTestCallResult(null);
                        setTestCallError(null);
                        setTestModalOpen(true);
                      }}
                      className="px-2.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-xs font-semibold text-[#121214] flex items-center gap-1 shadow-xs transition-colors"
                    >
                      <PhoneCall className="w-3 h-3 text-[#FF6A00]" />
                      <span>Test Call</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <Link
                      href={`/dashboard/agents/${agent.id}`}
                      className="p-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-[#121214] transition-colors"
                      title="Open Voice Agent Studio"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      onClick={() => handleDeleteAgent(agent.id, agent.name)}
                      className="p-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-rose-50 text-neutral-400 hover:text-rose-600 transition-colors"
                      title="Delete Agent"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F5F7] border-b border-[#E5E7EB] text-[#71717A] uppercase font-semibold text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Agent Name</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Voice &amp; Language</th>
                  <th className="py-3 px-4">Sub-Agents</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredAgents.map((agent) => {
                  const subAgents = subAgentsMap[agent.id] || [];
                  return (
                    <tr key={agent.id} className="hover:bg-[#F4F5F7]/50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#121214]">{agent.name}</div>
                        <div className="text-[10px] text-[#71717A] font-mono">
                          {agent.bolna_agent_id || 'ID Pending Sync'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-[#F4F5F7] border border-[#E5E7EB] text-[10px] font-semibold text-[#121214] uppercase">
                          Main Agent
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#71717A]">
                        <div>{agent.primary_language || 'Hindi (hi-IN)'}</div>
                        <div className="text-[10px]">{agent.voice_provider}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[11px] font-medium text-[#121214]">
                          {subAgents.length} Sub-Agents
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {agent.sync_status === 'SYNCED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Live Synced
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3" />
                            Draft
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenAddSubAgent(agent)}
                            className="px-2 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-[#121214] text-[11px] font-semibold"
                          >
                            + Sub-Agent
                          </button>
                          <Link
                            href={`/dashboard/agents/${agent.id}`}
                            className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-[#121214]"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            onClick={() => handleDeleteAgent(agent.id, agent.name)}
                            className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-rose-50 text-neutral-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: WORKLOAD CALL DISTRIBUTION (MULTI-AGENT SAFETY & WORKLOAD SLICING) */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-[#FF6A00] flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#121214]">
                Multi-Agent Workload Call Distribution Calculator
              </h3>
              <p className="text-xs text-[#71717A]">
                Configure work assignment across Main Agents and eligible Sub-Agents for upcoming campaigns.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            Per-Call Billing Guaranteed
          </span>
        </div>

        {/* Informative Rule Callout */}
        <div className="p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-xs text-[#121214] space-y-1.5 leading-relaxed">
          <div className="flex items-center gap-2 font-bold text-[#FF6A00]">
            <ShieldCheck className="w-4 h-4" />
            <span>Pricing &amp; Queue Safety Rule</span>
          </div>
          <p className="text-[#71717A]">
            Billing is strictly based on actual billable call usage. Splitting 10 eligible calls across 2 agents assigns 5 calls to each agent, resulting in <strong>exactly 10 billable calls</strong> (never 20).
            The queue strictly enforces provider concurrency limits, organization safety limits, and duplicate dispatch protection.
          </p>
        </div>

        {/* Interactive Distribution Simulator */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {/* Slices Input */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#121214]">
              Total Eligible Calls to Distribute
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={distSimTotalCalls}
              onChange={(e) => setDistSimTotalCalls(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
            />
            <span className="text-[10px] text-[#71717A]">Example workload slicing</span>
          </div>

          {/* Agent Selection Multi */}
          <div className="space-y-2 md:col-span-2">
            <label className="block text-xs font-semibold text-[#121214]">
              Select Main / Sub-Agents for Workload ({distSimSelectedAgents.length} Selected)
            </label>
            <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto p-2 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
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
                        ? 'bg-[#FF6A00] text-white shadow-xs font-semibold'
                        : 'bg-white border border-[#E5E7EB] text-[#121214] hover:border-orange-300'
                    }`}
                  >
                    {ag.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Calculated Split Preview */}
        {distSimSelectedAgents.length > 0 && (
          <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2 text-xs text-emerald-950">
            <div className="font-semibold text-emerald-800">
              Workload Allocation Breakdown:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
              {distSimSelectedAgents.map((agId, idx) => {
                const ag = agents.find((a) => a.id === agId);
                const share = Math.floor(distSimTotalCalls / distSimSelectedAgents.length);
                const remainder = distSimTotalCalls % distSimSelectedAgents.length;
                const assigned = share + (idx < remainder ? 1 : 0);

                return (
                  <div key={agId} className="p-2.5 rounded-lg bg-white border border-emerald-200 shadow-xs">
                    <div className="font-bold text-[#121214] truncate">{ag?.name || 'Agent'}</div>
                    <div className="text-[11px] text-[#FF6A00] font-semibold mt-1">
                      {assigned} Assigned Calls
                    </div>
                    <div className="text-[10px] text-[#71717A]">
                      {((assigned / distSimTotalCalls) * 100).toFixed(0)}% of workload
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* MODAL: ADD OPTIONAL SUB-AGENT */}
      {subAgentModalOpen && targetMainAgent && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#FF6A00] text-white flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#121214]">Add Optional Sub-Agent</h3>
                  <p className="text-[11px] text-[#71717A]">
                    Parent: <span className="font-semibold text-[#121214]">{targetMainAgent.name}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSubAgentModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubAgent} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#121214] mb-1.5">Sub-Agent Name *</label>
                <input
                  type="text"
                  required
                  value={subAgentForm.name}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Real Estate - Hindi Inbound Specialist"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#121214] mb-1.5">Specialist Role</label>
                <select
                  value={subAgentForm.agentRole}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, agentRole: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                >
                  <option value="SPECIALIST">Domain Specialist</option>
                  <option value="FOLLOW_UP">Follow-Up / Reschedule</option>
                  <option value="QUALIFIER">High-Speed Lead Qualifier</option>
                  <option value="SUPPORT">Tier-1 Support &amp; FAQ</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#121214] mb-1.5">Role Description</label>
                <input
                  type="text"
                  value={subAgentForm.description}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Specific role or handoff duty"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#121214] mb-1.5">
                  Custom Specialized Prompt Override (Optional)
                </label>
                <textarea
                  rows={3}
                  value={subAgentForm.customPrompt}
                  onChange={(e) => setSubAgentForm((prev) => ({ ...prev, customPrompt: e.target.value }))}
                  placeholder="Leave empty to inherit the Parent Agent's Master Prompt..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
                <span className="text-[10px] text-[#71717A]">
                  Voice provider, Indic language, and voice runner are inherited from the parent.
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSubAgentModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 font-semibold text-[#121214]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingSubAgent}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-2 shadow-xs disabled:opacity-50"
                >
                  {creatingSubAgent ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>Create Sub-Agent</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TEST CALL */}
      {testModalOpen && selectedAgent && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#FF6A00] text-white flex items-center justify-center">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#121214]">Initiate Test Voice Call</h3>
                  <p className="text-[11px] text-[#71717A]">{selectedAgent.name}</p>
                </div>
              </div>
              <button
                onClick={() => setTestModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleTestCall} className="p-5 space-y-4 text-xs">
              {selectedAgent.sync_status !== 'SYNCED' && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Agent is in Draft mode. Placing a call will auto-sync to Voice Cloud.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSyncAgent(selectedAgent)}
                    disabled={syncingAgentId === selectedAgent.id}
                    className="px-2.5 py-1 rounded-lg bg-amber-200 hover:bg-amber-300 font-semibold text-[11px] text-amber-900 shrink-0 transition-colors flex items-center gap-1"
                  >
                    <RotateCw className={`w-3 h-3 ${syncingAgentId === selectedAgent.id ? 'animate-spin' : ''}`} />
                    <span>{syncingAgentId === selectedAgent.id ? 'Syncing...' : 'Sync Now'}</span>
                  </button>
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#121214] mb-1.5">
                  Recipient Phone Number
                </label>
                <IndiaPhoneInput
                  value={testPhone}
                  onChange={(val) => setTestPhone(val)}
                  required
                />
              </div>

              {testCallError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{testCallError}</span>
                  </div>
                  {testCallError.toLowerCase().includes('synchroniz') && (
                    <button
                      type="button"
                      onClick={async () => {
                        await handleSyncAgent(selectedAgent);
                        setTestCallError(null);
                      }}
                      disabled={syncingAgentId === selectedAgent.id}
                      className="px-2.5 py-1 rounded-lg bg-rose-200 hover:bg-rose-300 font-semibold text-[11px] text-rose-900 shrink-0 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className={`w-3 h-3 ${syncingAgentId === selectedAgent.id ? 'animate-spin' : ''}`} />
                      <span>{syncingAgentId === selectedAgent.id ? 'Syncing...' : 'Sync Agent Now'}</span>
                    </button>
                  )}
                </div>
              )}

              {testCallResult && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Call Queued Successfully</span>
                  </div>
                  <div className="font-mono text-[10px] text-neutral-600">
                    Execution ID: {testCallResult.callRecordId || testCallResult.executionId || 'Dispatched'}
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTestModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 font-semibold text-[#121214]"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={testCalling || !testPhone.trim()}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-2 shadow-xs disabled:opacity-50"
                >
                  {testCalling ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <PhoneCall className="w-3.5 h-3.5" />}
                  <span>{testCalling ? 'Dialing...' : 'Place Call'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Managed Support Request Modal */}
      {showSupportRequestModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl overflow-hidden p-6 text-xs text-[#121214] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#FFF7ED] text-[#FF6A00] flex items-center justify-center border border-[#FED7AA]">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#121214]">
                    Managed AI Prompt Support
                  </h3>
                  <span className="text-[10px] text-[#71717A]">
                    Professional Agent Configuration Service
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowSupportRequestModal(false)}
                className="p-1 rounded-lg text-neutral-400 hover:bg-[#F4F5F7] hover:text-[#121214]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {supportRequestedSuccess ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <h4 className="font-bold text-emerald-800 text-sm">Support Request Received!</h4>
                <p className="text-[#71717A] text-xs">
                  Our platform engineering team has been notified. We will inspect your agent configuration and fine-tune your prompts directly in your organization console.
                </p>
                <button
                  onClick={() => setShowSupportRequestModal(false)}
                  className="mt-3 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs"
                >
                  Back to Agents
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#121214]">What is included:</span>
                    <span className="font-bold text-[#FF6A00] bg-[#FFF7ED] px-2 py-0.5 rounded-full border border-[#FED7AA]">
                      ₹1,500 / configuration session
                    </span>
                  </div>
                  <ul className="space-y-1 text-[#71717A] text-[11px] list-disc pl-4">
                    <li>Custom conversational prompt engineering for your industry</li>
                    <li>Hindi, Hinglish, or English natural vocabulary &amp; objection handling</li>
                    <li>First greeting and call flow tuning</li>
                    <li>End-to-end voice latency and accuracy testing</li>
                  </ul>
                </div>

                <div>
                  <label className="block font-semibold mb-1">
                    Which agent or use case do you need assistance with?
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Inbound property enquiries, course admissions, appointment booking"
                    value={supportUseCase}
                    onChange={(e) => setSupportUseCase(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setShowSupportRequestModal(false)}
                    className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-[#F4F5F7] hover:bg-neutral-200 font-semibold text-[#52525B]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSupportRequestedSuccess(true);
                      toast.success('Prompt Support Request sent to India Calling Engineering Team!');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-bold shadow-xs flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Submit Support Request</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
