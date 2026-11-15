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

  // Syncing state per agent
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchAgents = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/agents');
      if (!res.ok) {
        throw new Error(`Failed to load agents (${res.status})`);
      }
      const data = await res.json();
      setAgents(data.agents || []);
    } catch (err: any) {
      setError(err.message || 'Error loading agents');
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
      await fetchAgents();
    } catch (err: any) {
      alert(`Sync error: ${err.message}`);
    } finally {
      setSyncingId(null);
    }
  };

  const handleDeleteAgent = async (agentId: string, agentName: string) => {
    if (!confirm(`Are you sure you want to delete agent "${agentName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      setDeletingId(agentId);
      const res = await fetch(`/api/agents/${agentId}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete agent');
      }
      await fetchAgents();
    } catch (err: any) {
      alert(`Delete error: ${err.message}`);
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
      if (!res.ok || !data.success) {
        throw new Error(data.message || data.error || 'Failed to sync agent with Bolna');
      }

      setSyncNotice(`Agent synchronized and verified on Bolna Cloud (External ID: ${data.bolnaAgentId}). You can now dispatch your call.`);
      setSyncNeeded(false);
      await fetchAgents();
    } catch (err: any) {
      setTestCallError(err.message || 'Sync failed');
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
      setSyncNotice(null);

      const res = await fetch(`/api/agents/${selectedAgent.id}/test-call`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientPhone: testPhone,
          bypassCallingHours: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.canSync) {
          setSyncNeeded(true);
        }
        throw new Error(data.error || 'Test call failed');
      }

      setTestCallResult(data);
      setSyncNeeded(false);
    } catch (err: any) {
      setTestCallError(err.message || 'Failed to dispatch test call');
    } finally {
      setTestCalling(false);
    }
  };

  const filteredAgents = agents.filter(
    (a) =>
      a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (a.objective && a.objective.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (a.bolna_agent_id && a.bolna_agent_id.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Bot className="w-6 h-6 text-brand" />
            AI Voice Agents
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Build, configure, and synchronize autonomous voice calling agents with the Bolna Voice AI Cloud.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchAgents}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-800/80 hover:bg-zinc-700/80 text-zinc-300 transition-colors flex items-center gap-2"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/dashboard/agents/create"
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black transition-all shadow-md shadow-brand/20 flex items-center gap-2"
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
          className="w-full max-w-md px-3.5 py-2 text-sm rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-brand/60"
        />
        <div className="text-xs text-zinc-500">
          Showing {filteredAgents.length} of {agents.length} agent{agents.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Agents Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-brand animate-spin" />
          <p className="text-sm text-zinc-400">Loading AI agents from database...</p>
        </div>
      ) : filteredAgents.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-zinc-800 rounded-xl bg-zinc-900/20">
          <Bot className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
          <h3 className="text-base font-medium text-zinc-300">No voice agents found</h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1 mb-5">
            Create your first AI voice agent to start automating outbound calling operations.
          </p>
          <Link
            href="/dashboard/agents/create"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black shadow"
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
              className="rounded-xl border border-zinc-800/80 bg-[#121215] hover:border-zinc-700/80 transition-all p-5 flex flex-col justify-between"
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <h3 className="font-semibold text-base text-white tracking-tight flex items-center gap-2">
                      {agent.name}
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 uppercase">
                        {agent.agent_mode}
                      </span>
                    </h3>
                    <p className="text-xs text-zinc-400 line-clamp-2 mt-1">
                      {agent.objective || agent.description || 'General Purpose Voice Agent'}
                    </p>
                  </div>

                  {/* Sync status badge */}
                  <div>
                    {agent.sync_status === 'SYNCED' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        SYNCED
                      </span>
                    ) : agent.sync_status === 'FAILED' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full" title={agent.sync_error || 'Sync failed'}>
                        <AlertCircle className="w-3 h-3" />
                        FAILED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                        <Clock className="w-3 h-3" />
                        DRAFT
                      </span>
                    )}
                  </div>
                </div>

                {/* Technical Specs Pill Grid */}
                <div className="grid grid-cols-2 gap-2 my-4 text-xs">
                  <div className="p-2 rounded-lg bg-zinc-900/60 border border-zinc-800/60 flex items-center gap-2 text-zinc-300">
                    <Globe2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="truncate">{agent.primary_language}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-zinc-900/60 border border-zinc-800/60 flex items-center gap-2 text-zinc-300">
                    <Mic className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                    <span className="truncate capitalize">{agent.voice_id || agent.voice_provider}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-zinc-900/60 border border-zinc-800/60 flex items-center gap-2 text-zinc-300 col-span-2">
                    <Cpu className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{agent.llm_provider} / {agent.llm_model}</span>
                  </div>
                </div>

                {/* Bolna Agent ID */}
                <div className="text-[11px] text-zinc-500 font-mono truncate mb-4">
                  Bolna ID: {agent.bolna_agent_id || 'Not Synced'}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                <button
                  onClick={() => {
                    setSelectedAgent(agent);
                    setTestPhone('');
                    setTestCallResult(null);
                    setTestCallError(null);
                    setTestModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  Test Call
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleSyncAgent(agent)}
                    disabled={syncingId === agent.id}
                    title="Force sync with Bolna Cloud"
                    className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700/80 text-zinc-300 hover:text-white transition-colors"
                  >
                    <RotateCw className={`w-3.5 h-3.5 ${syncingId === agent.id ? 'animate-spin text-brand' : ''}`} />
                  </button>

                  <Link
                    href={`/dashboard/agents/${agent.id}`}
                    title="Edit Agent Studio"
                    className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700/80 text-zinc-300 hover:text-brand transition-colors"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </Link>

                  <button
                    onClick={() => handleDeleteAgent(agent.id, agent.name)}
                    disabled={deletingId === agent.id}
                    title="Delete Agent"
                    className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition-colors"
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
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] border border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setTestModalOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-white">Outbound Test Call</h3>
                <p className="text-xs text-zinc-400">Testing agent: {selectedAgent.name}</p>
              </div>
            </div>

            <form onSubmit={handleDispatchTestCall} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Indian Phone Number (10 digits)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-zinc-500 font-mono">+91</span>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    required
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    className="w-full pl-12 pr-3 py-2 text-sm rounded-lg bg-zinc-900 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-brand"
                  />
                </div>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Telephony rate: ₹3.50/min. Usage will be added to your next invoice.
                </p>
              </div>

              {testCallError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs space-y-2">
                  <div>{testCallError}</div>
                  {syncNeeded && (
                    <button
                      type="button"
                      onClick={handleSyncFromModal}
                      disabled={syncInProgress}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-brand text-black font-semibold text-xs hover:bg-brand/90 transition-colors shadow"
                    >
                      <RotateCw className={`w-3 h-3 ${syncInProgress ? 'animate-spin' : ''}`} />
                      {syncInProgress ? 'Synchronizing with Bolna...' : 'Synchronize Agent Now'}
                    </button>
                  )}
                </div>
              )}

              {syncNotice && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{syncNotice}</span>
                </div>
              )}

              {testCallResult && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Call Queued Successfully!
                  </div>
                  <div>Execution ID: <span className="font-mono text-white">{testCallResult.executionId}</span></div>
                  <div>Recipient: <span className="font-mono text-zinc-300">{testCallResult.maskedPhone}</span></div>
                  <div className="text-[10px] text-emerald-500/80">Call is live with Bolna Voice AI. Check the Call History ledger for status updates.</div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setTestModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={testCalling || !testPhone}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black flex items-center gap-2 shadow"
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
