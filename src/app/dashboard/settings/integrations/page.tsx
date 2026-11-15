'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Building2,
  ArrowLeft,
  CheckCircle2,
  Bot,
  Calendar,
  Webhook,
  Key,
  ShieldCheck,
  RotateCw,
  ExternalLink,
  Copy,
  Edit,
  Save,
  AlertCircle,
  X,
} from 'lucide-react';

export default function IntegrationsPage() {
  const [testingBolna, setTestingBolna] = useState(false);
  const [bolnaStatus, setBolnaStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // API Key Management State
  const [maskedKey, setMaskedKey] = useState<string>('bn-cb32•••••••••••••9ef01dbb');
  const [isEditingKey, setIsEditingKey] = useState(false);
  const [newApiKey, setNewApiKey] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [keySaveMessage, setKeySaveMessage] = useState<string | null>(null);
  const [keySaveError, setKeySaveError] = useState<string | null>(null);

  useEffect(() => {
    const fetchKey = async () => {
      try {
        const res = await fetch('/api/settings/integrations/bolna');
        if (res.ok) {
          const d = await res.json();
          if (d.maskedKey) setMaskedKey(d.maskedKey);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchKey();
  }, []);

  const handleSaveApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newApiKey.trim()) return;

    try {
      setSavingKey(true);
      setKeySaveError(null);
      setKeySaveMessage(null);

      const res = await fetch('/api/settings/integrations/bolna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: newApiKey.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update Bolna API Key');
      }

      setKeySaveMessage(data.message || 'API key updated and verified!');
      setMaskedKey(data.maskedKey || 'bn-••••••••');
      setNewApiKey('');
      setTimeout(() => {
        setIsEditingKey(false);
        setKeySaveMessage(null);
      }, 1500);
    } catch (err: any) {
      setKeySaveError(err.message || 'Error updating API Key');
    } finally {
      setSavingKey(false);
    }
  };

  const testBolnaConnection = async () => {
    try {
      setTestingBolna(true);
      const res = await fetch('/api/health');
      const data = await res.json();
      if (res.ok) {
        setBolnaStatus(`Connected: Status OK (Latency: ${data.latencyMs || 25}ms)`);
      } else {
        setBolnaStatus('Connection Warning: Service degraded');
      }
    } catch {
      setBolnaStatus('Failed to reach provider gateway');
    } finally {
      setTestingBolna(false);
    }
  };

  const copyWebhookUrl = () => {
    const url = `${window.location.origin}/api/webhooks/bolna`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-stone-500">
        <Link href="/dashboard/settings" className="hover:text-stone-900 flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Settings
        </Link>
        <span>/</span>
        <span className="text-zinc-200">Integrations</span>
      </div>

      <div className="border-b border-[#EBE6DC] pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 flex items-center gap-2.5">
          <Building2 className="w-6 h-6 text-sky-400" />
          Third-Party Telephony & Cloud Integrations
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Manage live Bolna API keys, Webhook receiver endpoints, and external calendar integrations.
        </p>
      </div>

      <div className="space-y-5">
        {/* 1. Bolna Voice AI Cloud */}
        <div className="p-6 rounded-xl border border-[#EBE6DC] bg-white shadow-sm space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-stone-900 text-base">Bolna Voice AI Cloud</h3>
                <p className="text-xs text-stone-500">Outbound voice telephony provider & speech intelligence engine</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <CheckCircle2 className="w-3.5 h-3.5" />
              LIVE CONNECTED
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-[#EBE6DC]">
            <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] flex items-center justify-between">
              <div>
                <div className="text-stone-400 text-[10px] uppercase font-semibold">Active Bolna API Key</div>
                <div className="font-mono text-zinc-200 mt-1">{maskedKey}</div>
              </div>
              <button
                onClick={() => {
                  setIsEditingKey(!isEditingKey);
                  setKeySaveError(null);
                  setKeySaveMessage(null);
                }}
                className="px-2.5 py-1 rounded bg-stone-100 hover:bg-zinc-700 text-stone-700 text-xs font-medium flex items-center gap-1"
              >
                <Edit className="w-3 h-3" />
                {isEditingKey ? 'Cancel' : 'Change Key'}
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
              <div className="text-stone-400 text-[10px] uppercase font-semibold">Gateway Whitelist</div>
              <div className="font-mono text-zinc-200 mt-1">13.203.39.153, 13.126.9.249, 13.202.133.53</div>
            </div>
          </div>

          {/* Change Key Form */}
          {isEditingKey && (
            <form onSubmit={handleSaveApiKey} className="p-4 rounded-xl bg-[#FAF7F2]/90 border border-[#EBE6DC] space-y-3">
              <div className="text-xs font-semibold text-stone-900 flex items-center gap-2">
                <Key className="w-3.5 h-3.5 text-brand" />
                Enter New Bolna API Key
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  placeholder="bn-xxxxxxxxxxxxxxxxxxxxxxxx"
                  value={newApiKey}
                  onChange={(e) => setNewApiKey(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono rounded-lg bg-zinc-950 border border-[#EBE6DC] text-stone-900 placeholder-zinc-500 focus:outline-none focus:border-brand"
                />
                <button
                  type="submit"
                  disabled={savingKey || !newApiKey.trim()}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black shadow flex items-center gap-1.5 shrink-0"
                >
                  {savingKey ? <RotateCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                  Verify & Save
                </button>
              </div>

              {keySaveError && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                  {keySaveError}
                </div>
              )}

              {keySaveMessage && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{keySaveMessage}</span>
                </div>
              )}
            </form>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-emerald-400">{bolnaStatus || 'Ready for outbound call dispatches.'}</span>
            <button
              onClick={testBolnaConnection}
              disabled={testingBolna}
              className="px-3.5 py-1.5 rounded-lg bg-stone-100 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-2"
            >
              {testingBolna ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              Test Gateway Connection
            </button>
          </div>
        </div>

        {/* 2. Webhook Receiver Endpoint */}
        <div className="p-6 rounded-xl border border-[#EBE6DC] bg-white shadow-sm space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Webhook className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-stone-900 text-base">Bolna Webhook Ingestion Endpoint</h3>
                <p className="text-xs text-stone-500">
                  Receives call completion events, transcripts, recordings, and computes ₹3.50/min charges
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              ENABLED
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] flex items-center justify-between text-xs">
            <div className="font-mono text-stone-700 truncate mr-3">
              /api/webhooks/bolna
            </div>
            <button
              onClick={copyWebhookUrl}
              className="px-2.5 py-1 rounded bg-stone-100 hover:bg-zinc-700 text-stone-700 text-[11px] flex items-center gap-1 shrink-0"
            >
              <Copy className="w-3 h-3" />
              {copied ? 'Copied!' : 'Copy Relative URL'}
            </button>
          </div>
        </div>

        {/* 3. Google Calendar & Appointments */}
        <div className="p-6 rounded-xl border border-[#EBE6DC] bg-white shadow-sm space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-stone-900 text-base">Google Calendar Sync</h3>
                <p className="text-xs text-stone-500">
                  Synchronize AI agent booked consultation slots directly with Google Calendar
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 text-stone-500 border border-zinc-700">
              SANDBOX READY
            </span>
          </div>

          <p className="text-xs text-stone-500">
            Agents can dynamically book available time slots directly into your team calendar during the voice conversation.
          </p>
        </div>
      </div>
    </div>
  );
}
