'use client';

import React, { useState, useEffect } from 'react';
import {
  Sliders,
  X,
  RotateCw,
  Check,
  AlertCircle,
  Flame,
  Zap,
  Snowflake,
  ShieldAlert,
  Save,
  RefreshCw,
  Info,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { ScoringCriterion, OrganizationScoringConfig } from '@/lib/services/leadScoringService';
import { ScoringModalSkeleton } from '@/components/ui/Skeleton';

interface LeadScoringConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export function LeadScoringConfigModal({ isOpen, onClose, onSaved }: LeadScoringConfigModalProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [criteria, setCriteria] = useState<ScoringCriterion[]>([]);
  const [hotThreshold, setHotThreshold] = useState<number>(70);
  const [warmThreshold, setWarmThreshold] = useState<number>(40);
  const [coldThreshold, setColdThreshold] = useState<number>(10);

  const fetchConfig = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/leads/scoring-config');
      if (!res.ok) throw new Error('Failed to load lead scoring configuration');
      const data = await res.json();
      if (data.config) {
        setCriteria(data.config.criteria || []);
        setHotThreshold(data.config.hotThreshold ?? 70);
        setWarmThreshold(data.config.warmThreshold ?? 40);
        setColdThreshold(data.config.coldThreshold ?? 10);
      }
    } catch (err: any) {
      setError(err.message || 'Error loading configuration');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchConfig();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleToggleCriterion = (id: string) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c))
    );
  };

  const handlePointsChange = (id: string, value: string) => {
    const num = parseInt(value, 10);
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, points: isNaN(num) ? 0 : num } : c))
    );
  };

  const isThresholdValid = hotThreshold > warmThreshold && warmThreshold > coldThreshold;

  const handleSave = async () => {
    if (!isThresholdValid) {
      toast.error('Thresholds must follow: Hot > Warm > Cold');
      return;
    }

    try {
      setSaving(true);
      setError(null);
      const res = await fetch('/api/leads/scoring-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          criteria,
          hotThreshold,
          warmThreshold,
          coldThreshold,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save configuration');

      toast.success(data.message || 'Lead scoring configuration saved & leads recalculated');
      if (onSaved) onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save configuration');
      toast.error(err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const executeRecalculate = async () => {
    try {
      setRecalculating(true);
      const res = await fetch('/api/leads/scoring-config/recalculate', {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Recalculation failed');

      toast.success(data.message || 'Lead scores recalculated successfully');
      if (onSaved) onSaved();
    } catch (err: any) {
      toast.error(err.message || 'Failed to recalculate lead scores');
    } finally {
      setRecalculating(false);
    }
  };

  const handleRecalculate = () => {
    toast.confirm(
      'Recalculate qualification scores for existing leads using current criteria? This action is auditable.',
      executeRecalculate,
      {
        title: 'Recalculate Lead Scores?',
        confirmText: 'Recalculate',
        cancelText: 'Cancel',
      }
    );
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-slate-900 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-50 text-[#FF6A00] border border-orange-200/80 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Lead Scoring Rules & Qualification Engine</h2>
              <p className="text-[11px] text-slate-500">
                Configure scoring criteria weights, negative signals, and temperature thresholds for your workspace.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <ScoringModalSkeleton />
          ) : (
            <>
              {/* Classification Thresholds Card */}
              <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">Qualification Thresholds</h3>
                    <p className="text-[11px] text-slate-500">
                      Determine lead classification tiers based on total points accumulated.
                    </p>
                  </div>
                  {!isThresholdValid && (
                    <span className="text-[10px] font-bold text-rose-600 bg-rose-100 px-2 py-0.5 rounded-md">
                      Invalid: Hot &gt; Warm &gt; Cold required
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {/* Hot */}
                  <div className="bg-white p-3 rounded-xl border border-orange-200 shadow-2xs space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-orange-600">
                      <Flame className="w-3.5 h-3.5 text-orange-500" />
                      <span>Hot Lead (🔥)</span>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-slate-500 font-medium">Score &ge;</span>
                      <input
                        type="number"
                        value={hotThreshold}
                        onChange={(e) => setHotThreshold(parseInt(e.target.value, 10) || 0)}
                        className="w-16 px-2 py-1 text-xs font-bold border rounded-lg text-slate-900 border-slate-200 focus:outline-none focus:border-[#FF6A00]"
                      />
                      <span className="text-[10px] text-slate-400">pts</span>
                    </div>
                  </div>

                  {/* Warm */}
                  <div className="bg-white p-3 rounded-xl border border-amber-200 shadow-2xs space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>Warm Lead (⚡)</span>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-slate-500 font-medium">Score &ge;</span>
                      <input
                        type="number"
                        value={warmThreshold}
                        onChange={(e) => setWarmThreshold(parseInt(e.target.value, 10) || 0)}
                        className="w-16 px-2 py-1 text-xs font-bold border rounded-lg text-slate-900 border-slate-200 focus:outline-none focus:border-[#FF6A00]"
                      />
                      <span className="text-[10px] text-slate-400">pts</span>
                    </div>
                  </div>

                  {/* Cold */}
                  <div className="bg-white p-3 rounded-xl border border-sky-200 shadow-2xs space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-sky-600">
                      <Snowflake className="w-3.5 h-3.5 text-sky-500" />
                      <span>Cold Lead (❄️)</span>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-slate-500 font-medium">Score &ge;</span>
                      <input
                        type="number"
                        value={coldThreshold}
                        onChange={(e) => setColdThreshold(parseInt(e.target.value, 10) || 0)}
                        className="w-16 px-2 py-1 text-xs font-bold border rounded-lg text-slate-900 border-slate-200 focus:outline-none focus:border-[#FF6A00]"
                      />
                      <span className="text-[10px] text-slate-400">pts</span>
                    </div>
                  </div>
                </div>

                {/* Score Range Legend */}
                <div className="text-[10px] text-slate-500 pt-1 flex items-center gap-2">
                  <Info className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>
                    Scores below {coldThreshold} pts are classified as Unqualified / Not Interested.
                  </span>
                </div>
              </div>

              {/* Criteria List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900">Scoring Signals & Criteria</h3>
                  <span className="text-[11px] text-slate-500">
                    {criteria.filter((c) => c.enabled).length} active criteria
                  </span>
                </div>

                <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden bg-white">
                  {criteria.map((c) => (
                    <div
                      key={c.id}
                      className={`p-3.5 flex items-center justify-between gap-4 transition-colors ${
                        c.enabled ? 'hover:bg-slate-50/70' : 'opacity-60 bg-slate-50/50'
                      }`}
                    >
                      {/* Left: Checkbox + Name + Description */}
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={c.enabled}
                          onChange={() => handleToggleCriterion(c.id)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-[#FF6A00] focus:ring-[#FF6A00] cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-900 truncate">{c.name}</span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${
                                c.category === 'Disqualification'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : c.category === 'Sentiment'
                                  ? 'bg-purple-50 text-purple-700 border-purple-200'
                                  : c.category === 'Intent'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {c.category}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{c.description}</p>
                        </div>
                      </div>

                      {/* Right: Points input */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-bold text-slate-400">
                          {c.points > 0 ? '+' : ''}
                        </span>
                        <input
                          type="number"
                          disabled={!c.enabled}
                          value={c.points}
                          onChange={(e) => handlePointsChange(c.id, e.target.value)}
                          className={`w-16 px-2 py-1 text-xs font-bold text-center border rounded-lg focus:outline-none focus:border-[#FF6A00] ${
                            c.points > 0
                              ? 'text-emerald-700 bg-emerald-50/50 border-emerald-200'
                              : c.points < 0
                              ? 'text-rose-700 bg-rose-50/50 border-rose-200'
                              : 'text-slate-700 bg-slate-50 border-slate-200'
                          }`}
                        />
                        <span className="text-[11px] text-slate-400">pts</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <button
            type="button"
            onClick={handleRecalculate}
            disabled={recalculating || loading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
            title="Recalculate existing leads against these rules (auditable action)"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin text-[#FF6A00]' : 'text-slate-500'}`} />
            <span>{recalculating ? 'Recalculating...' : 'Recalculate Existing Leads'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/60 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || recalculating || !isThresholdValid || loading}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold shadow-xs transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-white" />
              <span>{saving ? 'Saving & Recalculating...' : 'Save Configuration'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
