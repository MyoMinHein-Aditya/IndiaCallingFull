'use client';

import React, { useState, useEffect } from 'react';
import {
  Sliders,
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  AlertCircle,
  Flame,
  Zap,
  Snowflake,
  Save,
  RefreshCw,
  Info,
  Building,
  Check,
  Edit2,
  ChevronDown,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { ScoringCriterion, CriterionCategory } from '@/lib/services/leadScoringService';
import { ScoringModalSkeleton } from '@/components/ui/Skeleton';

interface LeadScoringConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

const CATEGORIES: CriterionCategory[] = [
  'Qualification',
  'Intent',
  'Engagement',
  'Sentiment',
  'Disqualification',
  'Custom',
];

export function LeadScoringConfigModal({ isOpen, onClose, onSaved }: LeadScoringConfigModalProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [criteria, setCriteria] = useState<ScoringCriterion[]>([]);
  const [hotThreshold, setHotThreshold] = useState<number>(70);
  const [warmThreshold, setWarmThreshold] = useState<number>(40);
  const [coldThreshold, setColdThreshold] = useState<number>(10);
  const [industry, setIndustry] = useState<string>('REAL_ESTATE');
  const [version, setVersion] = useState<number>(1);

  // New Criterion Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPoints, setNewPoints] = useState<number>(20);
  const [newCategory, setNewCategory] = useState<CriterionCategory>('Qualification');
  const [newCondition, setNewCondition] = useState('');

  // Row expand for editing matching condition
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
        setIndustry(data.config.industry || 'REAL_ESTATE');
        setVersion(data.config.version || 1);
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

  // Handlers for criterion manipulation
  const handleToggleCriterion = (id: string) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c))
    );
  };

  const handlePointsChange = (id: string, value: string) => {
    const num = parseInt(value, 10);
    setCriteria((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              points: isNaN(num) ? 0 : Math.max(-100, Math.min(100, num)),
              isNegative: !isNaN(num) && num < 0,
            }
          : c
      )
    );
  };

  const handleNameChange = (id: string, name: string) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, name } : c))
    );
  };

  const handleDescChange = (id: string, description: string) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, description } : c))
    );
  };

  const handleCategoryChange = (id: string, category: CriterionCategory) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, category } : c))
    );
  };

  const handleConditionChange = (id: string, matchingCondition: string) => {
    setCriteria((prev) =>
      prev.map((c) => (c.id === id ? { ...c, matchingCondition } : c))
    );
  };

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    setCriteria((prev) => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  const handleMoveDown = (index: number) => {
    if (index >= criteria.length - 1) return;
    setCriteria((prev) => {
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  const handleDeleteCriterion = (id: string, name: string) => {
    toast.confirm(
      `Are you sure you want to delete criterion "${name}"?`,
      () => {
        setCriteria((prev) => prev.filter((c) => c.id !== id));
        toast.info(`Criterion "${name}" removed. Click Save to persist.`);
      },
      {
        title: 'Delete Scoring Criterion',
        confirmText: 'Delete',
        cancelText: 'Keep',
      }
    );
  };

  const handleAddCriterion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim()) {
      toast.error('Criterion Name/Key is required');
      return;
    }

    const uniqueId = `crit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newCriterion: ScoringCriterion = {
      id: uniqueId,
      name: newKey.trim(),
      description: newDesc.trim() || `Measures ${newKey.trim()} intent signals`,
      points: Number(newPoints) || 0,
      enabled: true,
      category: newCategory,
      isNegative: Number(newPoints) < 0,
      matchingCondition: newCondition.trim() || newKey.trim().toLowerCase(),
      applicableDataType: 'string',
      displayOrder: criteria.length + 1,
      isCustom: true,
    };

    setCriteria((prev) => [newCriterion, ...prev]);
    setNewKey('');
    setNewDesc('');
    setNewPoints(20);
    setNewCondition('');
    setShowAddForm(false);
    toast.success(`Added criterion "${newCriterion.name}". Remember to Save!`);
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

      toast.success(data.message || 'Scoring configuration saved & leads recalculated');
      if (data.config?.version) setVersion(data.config.version);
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

  const executeResetToTemplate = async () => {
    try {
      setResetting(true);
      const res = await fetch('/api/leads/scoring-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset failed');

      if (data.config) {
        setCriteria(data.config.criteria || []);
        setHotThreshold(data.config.hotThreshold ?? 70);
        setWarmThreshold(data.config.warmThreshold ?? 40);
        setColdThreshold(data.config.coldThreshold ?? 10);
        setVersion(data.config.version || 1);
      }
      toast.success(data.message || 'Reset to industry vertical template completed');
      if (onSaved) onSaved();
    } catch (err: any) {
      toast.error(err.message || 'Failed to reset criteria');
    } finally {
      setResetting(false);
    }
  };

  const handleResetToTemplate = () => {
    toast.confirm(
      `Reset all scoring criteria to the default ${industry.replace(/_/g, ' ')} template? Any custom rules will be restored to industry defaults.`,
      executeResetToTemplate,
      {
        title: 'Reset to Industry Template?',
        confirmText: 'Reset to Template',
        cancelText: 'Cancel',
      }
    );
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-slate-900 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-[#FF6A00] border border-orange-200 flex items-center justify-center shrink-0">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">Lead Scoring & Industry Qualification Engine</h2>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-orange-100 text-[#FF6A00] border border-orange-200">
                  {industry.replace(/_/g, ' ')}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-200 text-slate-700">
                  v{version}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Industry-tailored criteria with editable keys, weights, and automated recalculations.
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
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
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

                <div className="text-[10px] text-slate-500 pt-1 flex items-center gap-2">
                  <Info className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>
                    Scores below {coldThreshold} pts are classified as Unqualified / Not Interested.
                  </span>
                </div>
              </div>

              {/* Criteria Section Header with Add Action */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">Configured Scoring Signals & Criteria</h3>
                    <p className="text-[11px] text-slate-500">
                      {criteria.filter((c) => c.enabled).length} active of {criteria.length} criteria. All keys, weights, and categories are editable.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(!showAddForm)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-50 text-[#FF6A00] hover:bg-orange-100 border border-orange-200 text-xs font-bold transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{showAddForm ? 'Cancel Add' : 'Add Criterion'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetToTemplate}
                      disabled={resetting}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200 text-xs font-semibold transition-all cursor-pointer"
                      title="Reset criteria to default template for this vertical"
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
                      <span className="hidden sm:inline">Reset Template</span>
                    </button>
                  </div>
                </div>

                {/* Inline Add New Criterion Form */}
                {showAddForm && (
                  <form
                    onSubmit={handleAddCriterion}
                    className="p-4 bg-orange-50/60 border border-orange-200 rounded-2xl space-y-3 animate-in fade-in slide-in-from-top-2 duration-150"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-orange-900">Add New Business Criterion</span>
                      <span className="text-[10px] text-orange-600">Stable internal ID will be generated</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-700 uppercase">Criterion Name / Key *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Course Demo, Site Visit, Financing Requirement"
                          value={newKey}
                          onChange={(e) => setNewKey(e.target.value)}
                          className="mt-1 w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#FF6A00]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase">Category *</label>
                        <select
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value as CriterionCategory)}
                          className="mt-1 w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[#FF6A00]"
                        >
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-700 uppercase">Description</label>
                        <input
                          type="text"
                          placeholder="What customer intent or fact does this signal measure?"
                          value={newDesc}
                          onChange={(e) => setNewDesc(e.target.value)}
                          className="mt-1 w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#FF6A00]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase">Weight / Points (-100 to 100)</label>
                        <input
                          type="number"
                          value={newPoints}
                          onChange={(e) => setNewPoints(parseInt(e.target.value, 10) || 0)}
                          className="mt-1 w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-[#FF6A00]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 uppercase">Matching Keywords / Conditions (Comma-separated)</label>
                      <input
                        type="text"
                        placeholder="e.g. demo class, trial, webinar, sample lecture"
                        value={newCondition}
                        onChange={(e) => setNewCondition(e.target.value)}
                        className="mt-1 w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#FF6A00]"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAddForm(false)}
                        className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold rounded-xl transition-colors shadow-2xs"
                      >
                        Add to Rules
                      </button>
                    </div>
                  </form>
                )}

                {/* Criteria Table List */}
                <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden bg-white shadow-2xs">
                  {criteria.map((c, index) => (
                    <div
                      key={c.id}
                      className={`p-3.5 flex flex-col gap-2 transition-colors ${
                        c.enabled ? 'hover:bg-slate-50/70' : 'opacity-60 bg-slate-50/50'
                      }`}
                    >
                      {/* Main Criterion Row */}
                      <div className="flex items-center justify-between gap-3">
                        {/* Left: Reorder + Checkbox + Editable Name */}
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {/* Reorder Buttons */}
                          <div className="flex flex-col gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveUp(index)}
                              disabled={index === 0}
                              className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                              title="Move up"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveDown(index)}
                              disabled={index === criteria.length - 1}
                              className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                              title="Move down"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>

                          {/* Checkbox */}
                          <input
                            type="checkbox"
                            checked={c.enabled}
                            onChange={() => handleToggleCriterion(c.id)}
                            className="h-4 w-4 rounded border-slate-300 text-[#FF6A00] focus:ring-[#FF6A00] cursor-pointer shrink-0"
                            title={c.enabled ? 'Disable this criterion' : 'Enable this criterion'}
                          />

                          {/* Name Input */}
                          <div className="min-w-0 flex-1 flex items-center gap-2">
                            <input
                              type="text"
                              value={c.name}
                              onChange={(e) => handleNameChange(c.id, e.target.value)}
                              className="text-xs font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-[#FF6A00] focus:outline-none w-full max-w-xs transition-colors"
                              title="Click to edit criterion name"
                            />

                            {/* Category Selector */}
                            <select
                              value={c.category}
                              onChange={(e) => handleCategoryChange(c.id, e.target.value as CriterionCategory)}
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border cursor-pointer focus:outline-none ${
                                c.category === 'Disqualification'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : c.category === 'Sentiment'
                                  ? 'bg-purple-50 text-purple-700 border-purple-200'
                                  : c.category === 'Intent'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : c.category === 'Engagement'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Right: Points input + Advanced settings toggle + Delete */}
                        <div className="flex items-center gap-2 shrink-0">
                          {/* Points Input */}
                          <div className="flex items-center gap-1">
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

                          {/* Toggle Keyword Details */}
                          <button
                            type="button"
                            onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                            className="p-1 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
                            title="Edit description and matching conditions"
                          >
                            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expandedId === c.id ? 'rotate-180 text-[#FF6A00]' : ''}`} />
                          </button>

                          {/* Delete button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteCriterion(c.id, c.name)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors"
                            title="Delete criterion"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Description input */}
                      <div className="pl-9 pr-2">
                        <input
                          type="text"
                          value={c.description}
                          onChange={(e) => handleDescChange(c.id, e.target.value)}
                          placeholder="Criterion description"
                          className="w-full text-[11px] text-slate-500 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-[#FF6A00] focus:outline-none transition-colors"
                        />
                      </div>

                      {/* Expanded Sub-details (Matching Condition keywords) */}
                      {expandedId === c.id && (
                        <div className="ml-9 mt-1 p-2.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 animate-in fade-in duration-100">
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-600">
                            <span>MATCHING CONDITIONS & KEYWORDS</span>
                            <span className="text-slate-400 font-mono text-[9px]">ID: {c.id}</span>
                          </div>
                          <input
                            type="text"
                            value={c.matchingCondition || ''}
                            onChange={(e) => handleConditionChange(c.id, e.target.value)}
                            placeholder="Comma-separated keywords or signals, e.g. visit, demo, 2bhk"
                            className="w-full px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#FF6A00]"
                          />
                          <p className="text-[10px] text-slate-400">
                            The AI extraction and deterministic scoring engine match call facts against these keywords.
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <button
            type="button"
            onClick={handleRecalculate}
            disabled={recalculating || loading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
            title="Recalculate existing leads against these rules (auditable action)"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin text-[#FF6A00]' : 'text-slate-500'}`} />
            <span>{recalculating ? 'Recalculating...' : 'Recalculate Leads'}</span>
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
