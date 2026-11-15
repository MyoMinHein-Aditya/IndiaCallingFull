'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Megaphone,
  Plus,
  Play,
  Pause,
  RotateCw,
  Trash2,
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Bot,
  X,
  Layers,
} from 'lucide-react';

interface Campaign {
  id: string;
  name: string;
  agent_id: string;
  agent_name: string;
  status: 'DRAFT' | 'SCHEDULED' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  schedule_type: string;
  concurrency_limit: number;
  retry_limit: number;
  total_leads: number;
  completed_leads: number;
  success_count: number;
  total_assigned_leads: number;
  created_at: string;
}

interface AgentOption {
  id: string;
  name: string;
  sync_status: string;
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newCampaignName, setNewCampaignName] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [concurrencyLimit, setConcurrencyLimit] = useState(5);
  const [createError, setCreateError] = useState<string | null>(null);

  // Action status
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchCampaigns = async () => {
    try {
      setLoading(true);
      setError(null);
      const [campRes, agentRes] = await Promise.all([
        fetch('/api/campaigns'),
        fetch('/api/agents'),
      ]);

      if (!campRes.ok) throw new Error('Failed to load campaigns');
      const campData = await campRes.json();
      setCampaigns(campData.campaigns || []);

      if (agentRes.ok) {
        const agentData = await agentRes.json();
        setAgents(agentData.agents || []);
        if (agentData.agents?.length > 0 && !selectedAgentId) {
          setSelectedAgentId(agentData.agents[0].id);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Error loading campaigns');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampaignName.trim() || !selectedAgentId) return;

    try {
      setCreating(true);
      setCreateError(null);
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCampaignName.trim(),
          agentId: selectedAgentId,
          concurrencyLimit,
          scheduleType: 'IMMEDIATE',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create campaign');
      }

      setCreateModalOpen(false);
      setNewCampaignName('');
      await fetchCampaigns();
    } catch (err: any) {
      setCreateError(err.message || 'Error creating campaign');
    } finally {
      setCreating(false);
    }
  };

  const handleStartCampaign = async (campaignId: string) => {
    try {
      setActionLoadingId(campaignId);
      const res = await fetch(`/api/campaigns/${campaignId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bypassCallingHours: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to start campaign');
      }
      alert(`Success: ${data.message}`);
      await fetchCampaigns();
    } catch (err: any) {
      alert(`Start error: ${err.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handlePauseCampaign = async (campaignId: string) => {
    try {
      setActionLoadingId(campaignId);
      const res = await fetch(`/api/campaigns/${campaignId}/pause`, { method: 'POST' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to pause campaign');
      }
      await fetchCampaigns();
    } catch (err: any) {
      alert(`Pause error: ${err.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteCampaign = async (campaignId: string, campaignName: string) => {
    if (!confirm(`Delete campaign "${campaignName}"?`)) return;
    try {
      setActionLoadingId(campaignId);
      const res = await fetch(`/api/campaigns/${campaignId}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete campaign');
      }
      await fetchCampaigns();
    } catch (err: any) {
      alert(`Delete error: ${err.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Megaphone className="w-6 h-6 text-amber-400" />
            Calling Campaigns
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Dispatch autonomous voice calling batches to lead lists using configured AI agents.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/campaigns/queue"
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-800/80 hover:bg-zinc-700/80 text-zinc-300 transition-colors flex items-center gap-2"
          >
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            Live Call Queue
          </Link>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black transition-all shadow-md shadow-brand/20 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Create Campaign
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Campaigns Table / Cards */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-brand animate-spin" />
          <p className="text-sm text-zinc-400">Loading campaigns...</p>
        </div>
      ) : campaigns.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-zinc-800 rounded-xl bg-zinc-900/20">
          <Megaphone className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
          <h3 className="text-base font-medium text-zinc-300">No calling campaigns created yet</h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1 mb-5">
            Launch a targeted calling campaign to contact your uploaded leads automatically.
          </p>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black shadow"
          >
            <Plus className="w-4 h-4" />
            Create Campaign
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {campaigns.map((camp) => {
            const total = camp.total_assigned_leads || camp.total_leads || 0;
            const completed = camp.completed_leads || 0;
            const percent = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
            const isLoading = actionLoadingId === camp.id;

            return (
              <div
                key={camp.id}
                className="rounded-xl border border-zinc-800/80 bg-[#121215] hover:border-zinc-700/80 transition-all p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="font-semibold text-base text-white tracking-tight">{camp.name}</h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        camp.status === 'RUNNING'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : camp.status === 'PAUSED'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : camp.status === 'COMPLETED'
                          ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                      }`}
                    >
                      {camp.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-zinc-400 mb-4">
                    <Bot className="w-3.5 h-3.5 text-brand" />
                    <span>Agent: {camp.agent_name || 'Unassigned'}</span>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5 my-4">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Progress</span>
                      <span>
                        {completed} / {total} Leads ({percent}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-brand to-emerald-400 transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-400 my-3">
                    <div className="p-2 rounded bg-zinc-900/60 border border-zinc-800/50">
                      Concurrency: <span className="font-semibold text-zinc-200">{camp.concurrency_limit} calls</span>
                    </div>
                    <div className="p-2 rounded bg-zinc-900/60 border border-zinc-800/50">
                      Success: <span className="font-semibold text-zinc-200">{camp.success_count}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-4 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  {camp.status === 'RUNNING' ? (
                    <button
                      onClick={() => handlePauseCampaign(camp.id)}
                      disabled={isLoading}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                  ) : (
                    <button
                      onClick={() => handleStartCampaign(camp.id)}
                      disabled={isLoading}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-xs font-semibold flex items-center gap-1.5"
                    >
                      {isLoading ? (
                        <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      Start Calling
                    </button>
                  )}

                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/dashboard/leads?campaignId=${camp.id}`}
                      title="View campaign leads"
                      className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700/80 text-zinc-300 hover:text-white"
                    >
                      <Users className="w-3.5 h-3.5" />
                    </Link>

                    <button
                      onClick={() => handleDeleteCampaign(camp.id, camp.name)}
                      disabled={isLoading}
                      title="Delete Campaign"
                      className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Campaign Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] border border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setCreateModalOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-white">Create New Campaign</h3>
                <p className="text-xs text-zinc-400">Set up outbound calling batch</p>
              </div>
            </div>

            <form onSubmit={handleCreateCampaign} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Campaign Name</label>
                <input
                  type="text"
                  placeholder="e.g. Q4 Real Estate Buyer Outreach"
                  required
                  value={newCampaignName}
                  onChange={(e) => setNewCampaignName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Select Voice Agent</label>
                <select
                  required
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-brand"
                >
                  {agents.length === 0 ? (
                    <option value="">No agents found (Create one in Agent Studio first)</option>
                  ) : (
                    agents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.sync_status})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Concurrency Limit (Simultaneous Calls)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={concurrencyLimit}
                  onChange={(e) => setConcurrencyLimit(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-brand"
                />
                <p className="text-[11px] text-zinc-500 mt-1">Recommended: 3 to 10 parallel channels.</p>
              </div>

              {createError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !newCampaignName || !selectedAgentId}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black flex items-center gap-2 shadow"
                >
                  {creating ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Create Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
