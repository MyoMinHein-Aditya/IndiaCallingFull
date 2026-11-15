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
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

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
}

export default function AgentsPage() {
  const { user, organization } = useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Test Call Modal state
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [testPhone, setTestPhone] = useState('');
  const [testCalling, setTestCalling] = useState(false);
  const [testCallResult, setTestCallResult] = useState<any | null>(null);
  const [testCallError, setTestCallError] = useState<string | null>(null);
  const [syncNeeded, setSyncNeeded] = useState(false);
  const [syncInProgress, setSyncInProgress] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Syncing & Deleting states
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchAgents = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/agents');
      if (!res.ok) {
        throw new Error('Failed to load agents');
      }
      const data = await res.json();
      setAgents(data.agents || []);
    } catch (err: any) {
      setError(err.message || 'Error fetching agents');
      toast.error(err.message || 'Error fetching agents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgents();
  }, []);

  const handleSyncAgent = async (agent: Agent) => {
    try {
      setSyncingId(agent.id);
      const res = await fetch(`/api/agents/${agent.id}/sync`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to sync agent with Bolna');
      }
      toast.success(`Agent "${agent.name}" synchronized with Bolna Cloud!`);
      await fetchAgents();
    } catch (err: any) {
      toast.error(`Sync error: ${err.message}`);
    } finally {
      setSyncingId(null);
    }
  };

  const handleDeleteAgent = async (agentId: string, agentName: string) => {
    const agreed = await confirm({
      title: 'Delete AI Agent',
      message: `Are you sure you want to delete agent "${agentName}"? This action cannot be undone.`,
      confirmText: 'Delete Agent',
      variant: 'danger',
    });

    if (!agreed) return;

    try {
      setDeletingId(agentId);
      const res = await fetch(`/api/agents/${agentId}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete agent');
      }
      toast.success(`Agent "${agentName}" deleted successfully`);
      await fetchAgents();
    } catch (err: any) {
      toast.error(`Delete error: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSyncFromModal = async () => {
    if (!selectedAgent) return;
    try {
      setSyncInProgress(true);
      setTestCallError(null);
      setSyncNotice(null);

      const res = await fetch(`/api/agents/${selectedAgent.id}/sync`, {
        method: 'POST',
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Synchronization failed.');
      }

      setSyncNotice(`Agent successfully synchronized with Bolna (ID: ${data.agent.bolna_agent_id}). You can now place test calls.`);
      setSyncNeeded(false);
      setSelectedAgent(data.agent);
      toast.success('Agent synchronized successfully!');
      await fetchAgents();
    } catch (err: any) {
      setTestCallError(`Synchronization failed: ${err.message}`);
      toast.error(`Synchronization failed: ${err.message}`);
    } finally {
      setSyncInProgress(false);
    }
  };

  const handleDispatchTestCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgent || !testPhone) return;

    try {
      setTestCalling(true);
      setTestCallError(null);
      setTestCallResult(null);
      setSyncNeeded(false);
      setSyncNotice(null);

      const res = await fetch(`/api/agents/${selectedAgent.id}/test-call`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientPhone: testPhone }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.syncNeeded) {
          setSyncNeeded(true);
        }
        throw new Error(data.error || 'Test call failed');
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

  const filteredAgents = agents.filter((a) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      (a.objective && a.objective.toLowerCase().includes(q)) ||
      (a.bolna_agent_id && a.bolna_agent_id.toLowerCase().includes(q))
    );
  });

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 flex items-center gap-2.5">
            <Bot className="w-6 h-6 text-[#FF6A00]" />
            Agent Studio &amp; Configurator
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Build, configure, and synchronize autonomous voice calling agents with the Bolna Voice AI Cloud.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchAgents}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#FAF7F2] text-stone-700 border border-[#EBE6DC] transition-all duration-150 active:scale-95 shadow-sm flex items-center gap-2"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF6A00]' : ''}`} />
            Refresh
          </button>
          <Link
            href="/dashboard/agents/create"
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm flex items-center gap-2 transition-all duration-150 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            Create Agent
          </Link>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="flex items-center justify-between gap-4">
        <input
          type="text"
          placeholder="Search agents by name, objective or Bolna ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full max-w-md px-4 py-2.5 text-sm rounded-xl bg-white border border-[#E2DDD5] text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] transition-colors"
        />
        <div className="text-xs text-stone-500 font-medium">
          Showing {filteredAgents.length} of {agents.length} agent{agents.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Agents Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
          <p className="text-sm text-stone-500">Loading AI agents from database...</p>
        </div>
      ) : filteredAgents.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#EBE6DC] rounded-3xl bg-white shadow-sm">
          <Bot className="w-12 h-12 text-stone-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-stone-800">No voice agents found</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-5">
            Create your first AI voice agent to start automating outbound calling operations.
          </p>
          <Link
            href="/dashboard/agents/create"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow transition-all duration-150 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            Create Agent
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredAgents.map((agent) => (
            <div
              key={agent.id}
              className="rounded-2xl border border-[#EBE6DC] bg-white hover:border-orange-200 hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between shadow-sm"
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <h3 className="font-semibold text-base text-stone-900 tracking-tight flex items-center gap-2">
                      {agent.name}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF7F2] text-stone-700 uppercase border border-[#EBE6DC]">
                        {agent.agent_mode}
                      </span>
                    </h3>
                    <p className="text-xs text-stone-500 line-clamp-2 mt-1">
                      {agent.objective || agent.description || 'General Purpose Voice Agent'}
                    </p>
                  </div>

                  {/* Sync status badge */}
                  <div>
                    {agent.sync_status === 'SYNCED' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00B853] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        SYNCED
                      </span>
                    ) : agent.sync_status === 'FAILED' ? (
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full"
                        title={agent.sync_error || 'Sync failed'}
                      >
                        <AlertCircle className="w-3 h-3" />
                        FAILED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                        <Clock className="w-3 h-3" />
                        DRAFT
                      </span>
                    )}
                  </div>
                </div>

                {/* Technical Specs Pill Grid */}
                <div className="grid grid-cols-2 gap-2 my-4 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] flex items-center gap-2 text-stone-700">
                    <Globe2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="truncate">{agent.primary_language}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] flex items-center gap-2 text-stone-700">
                    <Mic className="w-3.5 h-3.5 text-fuchsia-600 shrink-0" />
                    <span className="truncate capitalize">{agent.voice_id || agent.voice_provider}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] flex items-center gap-2 text-stone-700 col-span-2">
                    <Cpu className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="truncate">{agent.llm_provider} / {agent.llm_model}</span>
                  </div>
                </div>

                {/* Bolna Agent ID */}
                <div className="text-[11px] text-stone-500 font-mono truncate mb-4">
                  Bolna ID: {agent.bolna_agent_id || 'Not Synced'}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-[#EBE6DC] flex items-center justify-between gap-2">
                <button
                  onClick={() => {
                    setSelectedAgent(agent);
                    setTestPhone('');
                    setTestCallResult(null);
                    setTestCallError(null);
                    setTestModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#00B853] border border-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  Test Call
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleSyncAgent(agent)}
                    disabled={syncingId === agent.id}
                    title="Force sync with Bolna Cloud"
                    className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 hover:text-stone-900 transition-colors"
                  >
                    <RotateCw className={`w-3.5 h-3.5 ${syncingId === agent.id ? 'animate-spin text-[#FF6A00]' : ''}`} />
                  </button>

                  <Link
                    href={`/dashboard/agents/${agent.id}`}
                    title="Edit Agent Studio"
                    className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 hover:text-[#FF6A00] transition-colors"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </Link>

                  <button
                    onClick={() => handleDeleteAgent(agent.id, agent.name)}
                    disabled={deletingId === agent.id}
                    title="Delete Agent"
                    className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-500 hover:text-rose-700 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Test Call Modal */}
      {testModalOpen && selectedAgent && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-[#EBE6DC] rounded-3xl max-w-md w-full p-6 shadow-2xl relative animate-in zoom-in-95 duration-200">
            <button
              onClick={() => setTestModalOpen(false)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#00B853]">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-stone-900">Outbound Test Call</h3>
                <p className="text-xs text-stone-500">Testing agent: {selectedAgent.name}</p>
              </div>
            </div>

            <form onSubmit={handleDispatchTestCall} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Indian Phone Number (10 digits)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-xs text-stone-400 font-mono">+91</span>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    required
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    className="w-full pl-12 pr-3 py-2 text-sm rounded-xl bg-white border border-[#E2DDD5] text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00]"
                  />
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Telephony rate: ₹3.50/min. Usage will be added to your next invoice.
                </p>
              </div>

              {testCallError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs space-y-2">
                  <div>{testCallError}</div>
                  {syncNeeded && (
                    <button
                      type="button"
                      onClick={handleSyncFromModal}
                      disabled={syncInProgress}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF6A00] text-white font-semibold text-xs hover:bg-[#E55F00] transition-colors shadow-sm"
                    >
                      <RotateCw className={`w-3 h-3 ${syncInProgress ? 'animate-spin' : ''}`} />
                      {syncInProgress ? 'Synchronizing with Bolna...' : 'Synchronize Agent Now'}
                    </button>
                  )}
                </div>
              )}

              {syncNotice && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#00B853] text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{syncNotice}</span>
                </div>
              )}

              {testCallResult && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#00B853] text-xs space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Call Queued Successfully!
                  </div>
                  <div>Execution ID: <span className="font-mono text-stone-900 font-semibold">{testCallResult.executionId}</span></div>
                  <div>Recipient: <span className="font-mono text-stone-700">{testCallResult.maskedPhone}</span></div>
                  <div className="text-[10px] text-stone-500">Call is live with Bolna Voice AI. Check the Call History ledger for status updates.</div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setTestModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={testCalling || !testPhone}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#00B853] hover:bg-[#00A148] text-white flex items-center gap-2 shadow-sm transition-all duration-150 active:scale-95"
                >
                  {testCalling ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      Connecting...
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Dispatch Call
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
