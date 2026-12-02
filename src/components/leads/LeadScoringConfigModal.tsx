'use client';

import React, { useState, useEffect } from 'react';
import {
  Sliders,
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
  ChevronDown,
} from 'lucide-react';
import {
  Modal,
  ModalFooter,
  Button,
  Badge,
  Input,
  Select,
  useToast,
} from '@/components/ui';
import { ScoringModalSkeleton } from '@/components/ui/Skeleton';
import { ScoringCriterion, CriterionCategory } from '@/lib/services/leadScoringService';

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

export function LeadScoringConfigModal({
  isOpen,
  onClose,
  onSaved,
}: LeadScoringConfigModalProps) {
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

  const getCategoryVariant = (cat: CriterionCategory) => {
    switch (cat) {
      case 'Disqualification':
        return 'bg-[#FDF1EF] text-[#A61F1F] border-[#F3C9C2]';
      case 'Sentiment':
        return 'bg-[#F5F1E8] text-[#17150F] border-[#E6DFD1]';
      case 'Intent':
        return 'bg-[#EEF7EF] text-[#0F7240] border-[#C7E8D0]';
      case 'Engagement':
        return 'bg-[#FFF7E6] text-[#8F5300] border-[#F2D9A6]';
      default:
        return 'bg-[#EEF3F8] text-[#2F5E8C] border-[#C9D8E8]';
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="xl"
      title={
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="w-8 h-8 rounded-xl bg-[#FFF4E8] text-[#E65C00] border border-[#FCD9B6] flex items-center justify-center shrink-0">
            <Sliders className="w-4 h-4" />
          </span>
          <span>Lead Scoring &amp; Qualification Engine</span>
          <Badge variant="orange" size="sm">
            {industry.replace(/_/g, ' ')}
          </Badge>
          <Badge variant="neutral" size="sm">
            v{version}
          </Badge>
        </div>
      }
      description="Industry-tailored criteria with editable keys, weights, and automated recalculations."
      contentClassName="space-y-5"
    >
      {error && (
        <div className="p-3.5 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F] text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#C62828]" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <ScoringModalSkeleton />
      ) : (
        <>
          {/* Classification Thresholds Card */}
          <div className="bg-[#FAF7F0] rounded-2xl border border-[#E6DFD1] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-xs font-semibold text-[#17150F]">
                  Qualification Thresholds
                </h3>
                <p className="text-[11px] text-[#6E6556]">
                  Determine lead classification tiers based on total points accumulated.
                </p>
              </div>
              {!isThresholdValid && (
                <Badge variant="error" size="sm">
                  Invalid: Hot &gt; Warm &gt; Cold required
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="bg-[#FFFDF8] p-3 rounded-xl border border-[#FCD9B6] space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E65C00]">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Hot Lead</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#6E6556] font-medium">
                    Score &ge;
                  </span>
                  <input
                    type="number"
                    value={hotThreshold}
                    onChange={(e) =>
                      setHotThreshold(parseInt(e.target.value, 10) || 0)
                    }
                    className="w-16 px-2 py-1 text-xs font-bold border rounded-lg text-[#17150F] border-[#E6DFD1] focus:outline-none focus:border-[#E65C00]"
                  />
                  <span className="text-[11px] text-[#6E6556]">pts</span>
                </div>
              </div>

              <div className="bg-[#FFFDF8] p-3 rounded-xl border border-[#F2D9A6] space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B26A00]">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Warm Lead</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#6E6556] font-medium">
                    Score &ge;
                  </span>
                  <input
                    type="number"
                    value={warmThreshold}
                    onChange={(e) =>
                      setWarmThreshold(parseInt(e.target.value, 10) || 0)
                    }
                    className="w-16 px-2 py-1 text-xs font-bold border rounded-lg text-[#17150F] border-[#E6DFD1] focus:outline-none focus:border-[#E65C00]"
                  />
                  <span className="text-[11px] text-[#6E6556]">pts</span>
                </div>
              </div>

              <div className="bg-[#FFFDF8] p-3 rounded-xl border border-[#C9D8E8] space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2F5E8C]">
                  <Snowflake className="w-3.5 h-3.5" />
                  <span>Cold Lead</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#6E6556] font-medium">
                    Score &ge;
                  </span>
                  <input
                    type="number"
                    value={coldThreshold}
                    onChange={(e) =>
                      setColdThreshold(parseInt(e.target.value, 10) || 0)
                    }
                    className="w-16 px-2 py-1 text-xs font-bold border rounded-lg text-[#17150F] border-[#E6DFD1] focus:outline-none focus:border-[#E65C00]"
                  />
                  <span className="text-[11px] text-[#6E6556]">pts</span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[#6E6556] pt-1 flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-[#6E6556] shrink-0" />
              <span>
                Scores below {coldThreshold} pts are classified as Unqualified / Not
                Interested.
              </span>
            </div>
          </div>

          {/* Criteria Section Header with Add Action */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-xs font-semibold text-[#17150F]">
                  Configured Scoring Signals &amp; Criteria
                </h3>
                <p className="text-[11px] text-[#6E6556]">
                  {criteria.filter((c) => c.enabled).length} active of {criteria.length}{' '}
                  criteria. All keys, weights, and categories are editable.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddForm(!showAddForm)}
                  leftIcon={<Plus className="w-3.5 h-3.5 text-[#E65C00]" />}
                >
                  {showAddForm ? 'Cancel Add' : 'Add Criterion'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetToTemplate}
                  loading={resetting}
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  title="Reset criteria to default template for this vertical"
                >
                  <span className="hidden sm:inline">Reset Template</span>
                </Button>
              </div>
            </div>

            {/* Inline Add New Criterion Form */}
            {showAddForm && (
              <form
                onSubmit={handleAddCriterion}
                className="p-4 bg-[#FFF4E8]/70 border border-[#FCD9B6] rounded-2xl space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#17150F]">
                    Add New Business Criterion
                  </span>
                  <span className="text-[11px] text-[#C24D00]">
                    Stable internal ID will be generated
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-[#17150F] mb-1">
                      Criterion Name / Key *
                    </label>
                    <Input
                      type="text"
                      required
                      placeholder="e.g. Course Demo, Site Visit, Financing Requirement"
                      value={newKey}
                      onChange={(e) => setNewKey(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-[#17150F] mb-1">
                      Category *
                    </label>
                    <Select
                      value={newCategory}
                      onChange={(e) =>
                        setNewCategory(e.target.value as CriterionCategory)
                      }
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-[#17150F] mb-1">
                      Description
                    </label>
                    <Input
                      type="text"
                      placeholder="What customer intent or fact does this signal measure?"
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-[#17150F] mb-1">
                      Weight / Points (-100 to 100)
                    </label>
                    <Input
                      type="number"
                      value={newPoints}
                      onChange={(e) =>
                        setNewPoints(parseInt(e.target.value, 10) || 0)
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-[#17150F] mb-1">
                    Matching Keywords / Conditions (Comma-separated)
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. demo class, trial, webinar, sample lecture"
                    value={newCondition}
                    onChange={(e) => setNewCondition(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAddForm(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm">
                    Add to Rules
                  </Button>
                </div>
              </form>
            )}

            {/* Criteria Table List */}
            <div className="border border-[#E6DFD1] rounded-2xl divide-y divide-[#E6DFD1] overflow-hidden bg-[#FFFDF8]">
              {criteria.map((c, index) => (
                <div
                  key={c.id}
                  className={`p-3.5 flex flex-col gap-2 transition-colors ${
                    c.enabled ? 'hover:bg-[#FAF7F0]' : 'opacity-60 bg-[#F5F1E8]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="flex flex-col gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveUp(index)}
                          disabled={index === 0}
                          className="p-0.5 text-[#6E6556] hover:text-[#17150F] disabled:opacity-20 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveDown(index)}
                          disabled={index === criteria.length - 1}
                          className="p-0.5 text-[#6E6556] hover:text-[#17150F] disabled:opacity-20 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      <input
                        type="checkbox"
                        checked={c.enabled}
                        onChange={() => handleToggleCriterion(c.id)}
                        className="h-4 w-4 rounded border-[#D6CCB9] text-[#E65C00] focus:ring-[#E65C00] cursor-pointer shrink-0"
                        title={
                          c.enabled ? 'Disable this criterion' : 'Enable this criterion'
                        }
                      />

                      <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap">
                        <input
                          type="text"
                          value={c.name}
                          onChange={(e) => handleNameChange(c.id, e.target.value)}
                          className="text-xs font-semibold text-[#17150F] bg-transparent border-b border-transparent hover:border-[#D6CCB9] focus:border-[#E65C00] focus:outline-none w-full max-w-xs transition-colors"
                          title="Click to edit criterion name"
                        />

                        <select
                          value={c.category}
                          onChange={(e) =>
                            handleCategoryChange(
                              c.id,
                              e.target.value as CriterionCategory
                            )
                          }
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg border cursor-pointer focus:outline-none ${getCategoryVariant(
                            c.category
                          )}`}
                        >
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-semibold text-[#6E6556]">
                          {c.points > 0 ? '+' : ''}
                        </span>
                        <input
                          type="number"
                          disabled={!c.enabled}
                          value={c.points}
                          onChange={(e) =>
                            handlePointsChange(c.id, e.target.value)
                          }
                          className={`w-16 px-2 py-1 text-xs font-bold text-center border rounded-lg focus:outline-none focus:border-[#E65C00] ${
                            c.points > 0
                              ? 'text-[#0F7240] bg-[#EEF7EF] border-[#C7E8D0]'
                              : c.points < 0
                              ? 'text-[#A61F1F] bg-[#FDF1EF] border-[#F3C9C2]'
                              : 'text-[#17150F] bg-[#F5F1E8] border-[#E6DFD1]'
                          }`}
                        />
                        <span className="text-[11px] text-[#6E6556]">pts</span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expandedId === c.id ? null : c.id)
                        }
                        className="p-1 text-[#6E6556] hover:text-[#17150F] rounded-md transition-colors"
                        title="Edit description and matching conditions"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            expandedId === c.id ? 'rotate-180 text-[#E65C00]' : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteCriterion(c.id, c.name)}
                        className="p-1 text-[#6E6556] hover:text-[#C62828] rounded-md transition-colors"
                        title="Delete criterion"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="pl-9 pr-2">
                    <input
                      type="text"
                      value={c.description}
                      onChange={(e) => handleDescChange(c.id, e.target.value)}
                      placeholder="Criterion description"
                      className="w-full text-[11px] text-[#6E6556] bg-transparent border-b border-transparent hover:border-[#E6DFD1] focus:border-[#E65C00] focus:outline-none transition-colors"
                    />
                  </div>

                  {expandedId === c.id && (
                    <div className="ml-9 mt-1 p-3 bg-[#FAF7F0] border border-[#E6DFD1] rounded-xl space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-semibold text-[#17150F]">
                        <span>MATCHING CONDITIONS &amp; KEYWORDS</span>
                        <span className="text-[#6E6556] font-mono text-[9px]">
                          ID: {c.id}
                        </span>
                      </div>
                      <Input
                        type="text"
                        value={c.matchingCondition || ''}
                        onChange={(e) =>
                          handleConditionChange(c.id, e.target.value)
                        }
                        placeholder="Comma-separated keywords or signals, e.g. visit, demo, 2bhk"
                      />
                      <p className="text-[10px] text-[#6E6556]">
                        The AI extraction and deterministic scoring engine match call
                        facts against these keywords.
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <ModalFooter className="-mx-5 -mb-5 mt-5 justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={handleRecalculate}
          loading={recalculating}
          disabled={loading}
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          title="Recalculate existing leads against these rules (auditable action)"
        >
          {recalculating ? 'Recalculating...' : 'Recalculate Leads'}
        </Button>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSave}
            loading={saving}
            disabled={recalculating || !isThresholdValid || loading}
            leftIcon={<Save className="w-3.5 h-3.5" />}
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  );
}
