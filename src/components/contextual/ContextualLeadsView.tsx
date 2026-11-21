'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Users2,
  Search,
  RotateCw,
  Flame,
  Sun,
  Snowflake,
  Clock,
  Upload,
  FileSpreadsheet,
  X,
  PhoneCall,
  CheckCircle2,
  Download,
  HelpCircle,
  AlertTriangle,
  Building,
  MapPin,
  Check,
  ChevronRight,
  TrendingUp,
  Brain,
  FileText,
  Edit2,
  Shield,
  Layers,
  Sparkles,
} from 'lucide-react';

export type LeadTemperature = 'HOT' | 'WARM' | 'COLD' | 'UNCLASSIFIED';

interface Lead {
  id: string;
  full_name: string;
  phone_e164: string;
  maskedPhone?: string;
  email: string | null;
  company?: string | null;
  location?: string | null;
  status: string;
  qualification_status: string;
  lead_temperature?: LeadTemperature;
  ai_confidence?: number | string | null;
  recommended_next_action?: string | null;
  follow_up_required?: boolean;
  follow_up_status?: string | null;
  ai_analysis?: any;
  last_analyzed_call_id?: string | null;
  ai_analysis_status?: string | null;
  call_summary?: string | null;
  latest_call_status?: string | null;
  latest_call_id?: string | null;
  consent_status: string;
  source: string;
  notes: string | null;
  custom_message?: string | null;
  dynamic_variables?: Record<string, any>;
  call_attempts?: number;
  created_at: string;
  updated_at?: string;
}

interface IntelligenceSummary {
  totalLeads: number;
  totalAnalyzed: number;
  hotLeads: number;
  warmLeads: number;
  coldLeads: number;
  unclassifiedLeads: number;
  qualifiedLeads: number;
  pendingLeads: number;
  failedLeads: number;
}

interface ContextualLeadsViewProps {
  agentId?: string;
  campaignId?: string;
}

export function ContextualLeadsView({ agentId, campaignId }: ContextualLeadsViewProps) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [summary, setSummary] = useState<IntelligenceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [temperatureFilter, setTemperatureFilter] = useState<string>('ALL');
  const [qualifiedFilter, setQualifiedFilter] = useState<string>('ALL');

  // Modals state
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [editTempLead, setEditTempLead] = useState<Lead | null>(null);
  const [newTemp, setNewTemp] = useState<LeadTemperature>('HOT');
  const [tempReason, setTempReason] = useState('');
  const [updatingTemp, setUpdatingTemp] = useState(false);

  // Import Modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importStep, setImportStep] = useState<'upload' | 'preview' | 'summary'>('upload');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importDragActive, setImportDragActive] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importPreviewData, setImportPreviewData] = useState<any>(null);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [importSummaryResult, setImportSummaryResult] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (agentId) params.append('agentId', agentId);
      if (campaignId) params.append('campaignId', campaignId);
      if (temperatureFilter !== 'ALL') params.append('temperature', temperatureFilter);
      if (qualifiedFilter === 'QUALIFIED') params.append('qualified', 'true');
      if (qualifiedFilter === 'UNQUALIFIED') params.append('qualified', 'false');
      if (search.trim()) params.append('search', search.trim());
      params.append('limit', '100');

      // If campaignId exists, query campaign leads route with full AI metrics
      const url = campaignId ? `/api/campaigns/${campaignId}/leads?${params.toString()}` : `/api/leads?${params.toString()}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setLeads(data.leads || []);
        if (data.summary) {
          setSummary(data.summary);
        }
      }
    } catch (err) {
      console.error('Failed to fetch contextual leads:', err);
    } finally {
      setLoading(false);
    }
  }, [agentId, campaignId, temperatureFilter, qualifiedFilter, search]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // Update lead temperature with audit log
  const handleSaveTemperature = async () => {
    if (!editTempLead || !campaignId) return;
    try {
      setUpdatingTemp(true);
      const res = await fetch(`/api/campaigns/${campaignId}/leads/${editTempLead.id}/temperature`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          temperature: newTemp,
          reason: tempReason.trim() || 'Manual sales manager adjustment',
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update temperature');
      }

      setEditTempLead(null);
      setTempReason('');
      await fetchLeads();
    } catch (err: any) {
      alert(err.message || 'Error updating temperature');
    } finally {
      setUpdatingTemp(false);
    }
  };

  // Handle Drag & Drop File Upload
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setImportDragActive(true);
    } else if (e.type === 'dragleave') {
      setImportDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setImportDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleSelectedFile = (file: File) => {
    const name = file.name.toLowerCase();
    if (!name.endsWith('.xlsx') && !name.endsWith('.xls') && !name.endsWith('.csv')) {
      setImportError('Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.');
      return;
    }
    setImportError(null);
    setImportFile(file);
    uploadForPreview(file);
  };

  const uploadForPreview = async (file: File, mappingOverride?: any) => {
    if (!campaignId) return;
    try {
      setImportLoading(true);
      setImportError(null);
      const formData = new FormData();
      formData.append('file', file);
      formData.append('mode', 'preview');
      if (mappingOverride) {
        formData.append('columnMapping', JSON.stringify(mappingOverride));
      }

      const res = await fetch(`/api/campaigns/${campaignId}/contacts/import`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to parse file');
      }

      setImportPreviewData(data);
      if (data.columnMapping) {
        setColumnMapping(data.columnMapping);
      }
      setImportStep('preview');
    } catch (err: any) {
      setImportError(err.message || 'Failed to process file preview');
    } finally {
      setImportLoading(false);
    }
  };

  const commitImport = async () => {
    if (!campaignId || !importPreviewData) return;
    try {
      setImportLoading(true);
      setImportError(null);

      const res = await fetch(`/api/campaigns/${campaignId}/contacts/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'commit',
          previewRows: importPreviewData.previewRows,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to commit import');
      }

      setImportSummaryResult(data);
      setImportStep('summary');
      await fetchLeads();
    } catch (err: any) {
      setImportError(err.message || 'Failed to commit import');
    } finally {
      setImportLoading(false);
    }
  };

  const resetImportModal = () => {
    setImportModalOpen(false);
    setImportStep('upload');
    setImportFile(null);
    setImportPreviewData(null);
    setImportError(null);
    setImportSummaryResult(null);
  };

  const renderTemperatureBadge = (temp?: string, interactive = false, lead?: Lead) => {
    const t = (temp || 'UNCLASSIFIED').toUpperCase();
    let badge = (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 text-neutral-600 border border-neutral-200">
        <HelpCircle className="w-2.5 h-2.5 text-neutral-400" />
        UNCLASSIFIED
      </span>
    );

    if (t === 'HOT' || t === 'HOT LEAD') {
      badge = (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          <Flame className="w-2.5 h-2.5 text-rose-500 fill-rose-500" />
          HOT LEAD
        </span>
      );
    } else if (t === 'WARM' || t === 'WARM LEAD') {
      badge = (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
          <Sun className="w-2.5 h-2.5 text-amber-500" />
          WARM LEAD
        </span>
      );
    } else if (t === 'COLD' || t === 'COLD LEAD') {
      badge = (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
          <Snowflake className="w-2.5 h-2.5 text-blue-400" />
          COLD LEAD
        </span>
      );
    }

    if (interactive && lead && campaignId) {
      return (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setEditTempLead(lead);
            setNewTemp((lead.lead_temperature || 'HOT') as LeadTemperature);
          }}
          className="group relative cursor-pointer hover:opacity-85 transition-opacity"
          title="Click to manually correct lead temperature"
        >
          {badge}
        </button>
      );
    }

    return badge;
  };

  return (
    <div className="space-y-4">
      {/* Module 3 KPI Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <div className="p-3.5 rounded-2xl bg-white border border-[#E5E7EB] shadow-xs space-y-0.5">
            <div className="text-[10px] text-[#71717A] font-semibold uppercase">Total Leads</div>
            <div className="text-xl font-bold text-[#121214]">{summary.totalLeads}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-[#E5E7EB] shadow-xs space-y-0.5">
            <div className="text-[10px] text-[#71717A] font-semibold uppercase">AI Analyzed</div>
            <div className="text-xl font-bold text-indigo-700">{summary.totalAnalyzed}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-rose-200 shadow-xs space-y-0.5">
            <div className="text-[10px] text-rose-700 font-semibold uppercase flex items-center gap-1">
              <Flame className="w-3 h-3 text-rose-500 fill-rose-500" />
              HOT Leads
            </div>
            <div className="text-xl font-bold text-rose-600">{summary.hotLeads}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-amber-200 shadow-xs space-y-0.5">
            <div className="text-[10px] text-amber-700 font-semibold uppercase flex items-center gap-1">
              <Sun className="w-3 h-3 text-amber-500" />
              WARM Leads
            </div>
            <div className="text-xl font-bold text-amber-600">{summary.warmLeads}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-blue-200 shadow-xs space-y-0.5">
            <div className="text-[10px] text-blue-700 font-semibold uppercase flex items-center gap-1">
              <Snowflake className="w-3 h-3 text-blue-400" />
              COLD Leads
            </div>
            <div className="text-xl font-bold text-blue-600">{summary.coldLeads}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-emerald-200 shadow-xs space-y-0.5">
            <div className="text-[10px] text-emerald-700 font-semibold uppercase">Qualified Ratio</div>
            <div className="text-xl font-bold text-emerald-700">
              {summary.totalLeads > 0 ? `${Math.round((summary.qualifiedLeads / summary.totalLeads) * 100)}%` : '0%'}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-[#E5E7EB] shadow-xs space-y-0.5">
            <div className="text-[10px] text-[#71717A] font-semibold uppercase">Pending Queued</div>
            <div className="text-xl font-bold text-neutral-600">{summary.pendingLeads}</div>
          </div>
        </div>
      )}

      {/* Controls Bar & Exports */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-[#E5E7EB]">
        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              placeholder="Search name, phone, company, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-[#121214] placeholder-[#71717A] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
            />
          </div>

          {/* Temperature Filter */}
          <div className="flex items-center gap-1 bg-[#F4F5F7] p-1 rounded-xl border border-[#E5E7EB] text-[11px] font-semibold overflow-x-auto">
            {['ALL', 'HOT', 'WARM', 'COLD', 'UNCLASSIFIED'].map((t) => (
              <button
                key={t}
                onClick={() => setTemperatureFilter(t)}
                className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
                  temperatureFilter === t
                    ? 'bg-[#FF6A00] text-white shadow-xs'
                    : 'text-[#71717A] hover:text-[#121214]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Qualified Filter */}
          <div className="flex items-center gap-1 bg-[#F4F5F7] p-1 rounded-xl border border-[#E5E7EB] text-[11px] font-semibold">
            {['ALL', 'QUALIFIED'].map((q) => (
              <button
                key={q}
                onClick={() => setQualifiedFilter(q)}
                className={`px-2 py-1 rounded-lg transition-all ${
                  qualifiedFilter === q
                    ? 'bg-[#121214] text-white shadow-xs'
                    : 'text-[#71717A] hover:text-[#121214]'
                }`}
              >
                {q === 'ALL' ? 'All Leads' : 'Qualified Only'}
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          {campaignId && (
            <>
              {/* Export JSON (Module 4) */}
              <a
                href={`/api/campaigns/${campaignId}/leads/export/json`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-[#121214] text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                title="Download JSON Lead Intelligence export conforming to schema"
              >
                <Download className="w-3.5 h-3.5 text-neutral-500" />
                <span>JSON Export</span>
              </a>

              {/* Export Excel (Module 5) */}
              <a
                href={`/api/campaigns/${campaignId}/leads/export/xlsx`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                title="Download multi-sheet Sales Excel report (All, Hot, Warm, Cold, Summary)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Sales Excel</span>
              </a>

              {/* Import Contacts Modal Trigger (Module 1) */}
              <button
                onClick={() => {
                  setImportStep('upload');
                  setImportModalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Contacts</span>
              </button>
            </>
          )}

          <button
            onClick={fetchLeads}
            className="p-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-neutral-500"
            title="Refresh Leads"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Leads Table */}
      {loading ? (
        <div className="p-12 text-center flex flex-col items-center justify-center gap-2 text-xs text-[#71717A]">
          <RotateCw className="w-6 h-6 animate-spin text-[#FF6A00]" />
          <span>Analyzing campaign intelligence & leads...</span>
        </div>
      ) : leads.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center space-y-2">
          <Brain className="w-8 h-8 text-neutral-300 mx-auto" />
          <div className="text-xs font-semibold text-[#121214]">No matching leads found</div>
          <p className="text-[11px] text-[#71717A]">
            Upload contacts or run outbound campaign dispatches to trigger AI lead generation.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F5F7] border-b border-[#E5E7EB] text-[#71717A] uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-2.5 px-3.5">Customer / Company</th>
                  <th className="py-2.5 px-3.5">Phone (E.164)</th>
                  <th className="py-2.5 px-3.5">Location</th>
                  <th className="py-2.5 px-3.5">AI Temperature</th>
                  <th className="py-2.5 px-3.5">Confidence</th>
                  <th className="py-2.5 px-3.5">Recommended Action</th>
                  <th className="py-2.5 px-3.5">Follow-up</th>
                  <th className="py-2.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#F4F5F7]/50 transition-colors">
                    <td className="py-2.5 px-3.5">
                      <div className="font-semibold text-[#121214]">{lead.full_name}</div>
                      {lead.company && (
                        <div className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                          <Building className="w-2.5 h-2.5" />
                          <span>{lead.company}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-[11px] text-[#71717A]">
                      {lead.maskedPhone || lead.phone_e164}
                    </td>
                    <td className="py-2.5 px-3.5 text-neutral-600 text-[11px]">
                      {lead.location ? (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-2.5 h-2.5 text-neutral-400" />
                          {lead.location}
                        </span>
                      ) : (
                        <span className="text-neutral-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {renderTemperatureBadge(lead.lead_temperature, true, lead)}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-[11px] text-neutral-700">
                      {lead.ai_confidence !== null && lead.ai_confidence !== undefined
                        ? `${Math.round(parseFloat(String(lead.ai_confidence)) * 100)}%`
                        : '-'}
                    </td>
                    <td className="py-2.5 px-3.5 max-w-xs truncate text-[11px] text-neutral-700">
                      {lead.recommended_next_action || (
                        <span className="text-neutral-400 italic">Pending analysis</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {lead.follow_up_required ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <Clock className="w-2.5 h-2.5" />
                          REQUIRED
                        </span>
                      ) : (
                        <span className="text-neutral-400 text-[10px]">None</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 text-right whitespace-nowrap space-x-1.5">
                      <button
                        onClick={() => setSelectedLead(lead)}
                        className="px-2 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-[11px] font-semibold text-[#121214]"
                      >
                        Intelligence
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Temperature Edit Modal (Module 3 requirement) */}
      {editTempLead && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">Update Lead Temperature</h3>
              </div>
              <button
                onClick={() => setEditTempLead(null)}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <span className="text-neutral-500">Contact:</span>{' '}
                <strong className="text-neutral-900">{editTempLead.full_name}</strong>{' '}
                <span className="font-mono text-neutral-500">({editTempLead.phone_e164})</span>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1.5">Select New Temperature:</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['HOT', 'WARM', 'COLD', 'UNCLASSIFIED'] as LeadTemperature[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewTemp(t)}
                      className={`p-2 rounded-xl text-center font-bold text-xs border transition-all ${
                        newTemp === t
                          ? t === 'HOT'
                            ? 'bg-rose-50 border-rose-400 text-rose-700 shadow-xs'
                            : t === 'WARM'
                            ? 'bg-amber-50 border-amber-400 text-amber-700 shadow-xs'
                            : t === 'COLD'
                            ? 'bg-blue-50 border-blue-400 text-blue-700 shadow-xs'
                            : 'bg-neutral-100 border-neutral-400 text-neutral-800 shadow-xs'
                          : 'bg-white border-neutral-200 text-neutral-500 hover:bg-neutral-50'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Reason for Adjustment (Audit Log):</label>
                <textarea
                  rows={2}
                  value={tempReason}
                  onChange={(e) => setTempReason(e.target.value)}
                  placeholder="e.g., Customer confirmed budget on WhatsApp callback..."
                  className="w-full p-2.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-[#121214] text-xs focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setEditTempLead(null)}
                  className="px-3.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-white font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveTemperature}
                  disabled={updatingTemp}
                  className="px-4 py-1.5 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {updatingTemp ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save Temperature</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lead Intelligence Full Profile Modal */}
      {selectedLead && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#121214]">{selectedLead.full_name}</h3>
                  {renderTemperatureBadge(selectedLead.lead_temperature)}
                </div>
                <p className="text-[11px] font-mono text-[#71717A] mt-0.5">
                  {selectedLead.phone_e164} {selectedLead.email ? `• ${selectedLead.email}` : ''}
                </p>
              </div>
              <button
                onClick={() => setSelectedLead(null)}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs overflow-y-auto">
              {/* Sales Action Plan */}
              <div className="p-3.5 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-1.5">
                <div className="text-[11px] font-bold text-orange-900 uppercase flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-orange-600" />
                  Recommended Sales Action
                </div>
                <div className="text-xs text-orange-950 font-medium">
                  {selectedLead.recommended_next_action || 'No immediate action recorded.'}
                </div>
                {selectedLead.ai_analysis?.sales?.follow_up_notes && (
                  <div className="text-[11px] text-orange-800 pt-1 border-t border-orange-200/60">
                    <strong>Notes:</strong> {selectedLead.ai_analysis.sales.follow_up_notes}
                  </div>
                )}
              </div>

              {/* Customer Intent & Use Case */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-1">
                  <span className="text-[10px] text-neutral-500 font-semibold uppercase">Company & Location</span>
                  <div className="font-semibold text-neutral-900">{selectedLead.company || 'Not Specified'}</div>
                  <div className="text-neutral-600 text-[11px]">{selectedLead.location || 'Location on file'}</div>
                </div>

                <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-1">
                  <span className="text-[10px] text-neutral-500 font-semibold uppercase">Confidence & Qualified</span>
                  <div className="font-semibold text-neutral-900">
                    {selectedLead.ai_confidence ? `${Math.round(parseFloat(String(selectedLead.ai_confidence)) * 100)}% Confidence` : 'Unrated'}
                  </div>
                  <div className="text-emerald-700 text-[11px] font-medium">
                    {selectedLead.qualification_status}
                  </div>
                </div>
              </div>

              {/* AI Conversation Summary & Call History Analysis */}
              {(selectedLead.call_summary || selectedLead.ai_analysis?.conversation_analysis?.summary || selectedLead.ai_analysis?.summary) ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#121214] text-xs flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
                      Call History AI Analysis &amp; Narrative Summary
                    </span>
                    {selectedLead.latest_call_status && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-700 font-mono">
                        Call: {selectedLead.latest_call_status}
                      </span>
                    )}
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5E7EB] text-[#121214] leading-relaxed text-[11px] font-sans">
                    {selectedLead.call_summary || selectedLead.ai_analysis?.conversation_analysis?.summary || selectedLead.ai_analysis?.summary}
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-[11px] text-[#71717A] italic">
                  No call transcript analysis available yet for this prospect. Dispatches will generate natural-language qualification summaries.
                </div>
              )}

              {/* Buying Signals & Objections */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1">
                  <div className="font-bold text-emerald-900 text-[10px] uppercase">Buying Signals</div>
                  {selectedLead.ai_analysis?.conversation_analysis?.buying_signals?.length > 0 ? (
                    <ul className="list-disc list-inside space-y-0.5 text-emerald-800 text-[11px]">
                      {selectedLead.ai_analysis.conversation_analysis.buying_signals.map((sig: string, i: number) => (
                        <li key={i}>{sig}</li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-neutral-400 italic text-[11px]">None detected</span>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200 space-y-1">
                  <div className="font-bold text-rose-900 text-[10px] uppercase">Key Objections</div>
                  {(selectedLead.ai_analysis?.conversation_analysis?.key_objections || selectedLead.ai_analysis?.conversation_analysis?.objections)?.length > 0 ? (
                    <ul className="list-disc list-inside space-y-0.5 text-rose-800 text-[11px]">
                      {(selectedLead.ai_analysis.conversation_analysis.key_objections || selectedLead.ai_analysis.conversation_analysis.objections).map((obj: string, i: number) => (
                        <li key={i}>{obj}</li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-neutral-400 italic text-[11px]">None detected</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Module 1: Excel & CSV Drag-and-Drop Contact Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">
                  {importStep === 'upload' && 'Import Campaign Contacts (Excel / CSV)'}
                  {importStep === 'preview' && 'Import Validation & Duplicate Preview'}
                  {importStep === 'summary' && 'Import Complete Summary'}
                </h3>
              </div>
              <button
                onClick={resetImportModal}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs overflow-y-auto">
              {/* STEP 1: Upload */}
              {importStep === 'upload' && (
                <div className="space-y-4">
                  <div
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                      importDragActive
                        ? 'border-[#FF6A00] bg-orange-50/50'
                        : 'border-[#E5E7EB] hover:border-[#FF6A00] bg-[#F4F5F7]/50'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleSelectedFile(e.target.files[0]);
                        }
                      }}
                    />
                    <Upload className="w-8 h-8 text-[#FF6A00] mx-auto mb-2" />
                    <div className="font-bold text-sm text-[#121214]">
                      Drag and drop your file here, or browse
                    </div>
                    <p className="text-[11px] text-[#71717A] mt-1">
                      Supports XLSX, XLS, and CSV files
                    </p>
                  </div>

                  <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-[11px] text-neutral-600 space-y-1">
                    <div className="font-semibold text-neutral-900">Supported columns:</div>
                    <div>• <strong>Customer Name:</strong> name, full_name, customer_name</div>
                    <div>• <strong>Phone Number:</strong> phone, mobile, contact (normalized to +91XXXXXXXXXX)</div>
                    <div>• <strong>Email, Company, Location:</strong> optional CRM attributes</div>
                    <div>• <strong>Custom Variables:</strong> any additional columns are preserved</div>
                  </div>

                  {importLoading && (
                    <div className="flex items-center justify-center gap-2 text-neutral-600 py-3">
                      <RotateCw className="w-4 h-4 animate-spin text-[#FF6A00]" />
                      <span>Parsing workbook and checking duplicate records...</span>
                    </div>
                  )}

                  {importError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
                      {importError}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2: Preview & Duplicate Detection */}
              {importStep === 'preview' && importPreviewData && (
                <div className="space-y-4">
                  {/* Summary Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-[10px] text-emerald-700 font-semibold uppercase">New Contacts</div>
                      <div className="text-base font-bold text-emerald-800">
                        {importPreviewData.summary?.newContacts || 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200">
                      <div className="text-[10px] text-indigo-700 font-semibold uppercase">Existing Contacts</div>
                      <div className="text-base font-bold text-indigo-800">
                        {importPreviewData.summary?.existingContacts || 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                      <div className="text-[10px] text-amber-700 font-semibold uppercase">In This Campaign</div>
                      <div className="text-base font-bold text-amber-800">
                        {importPreviewData.summary?.alreadyInCampaign || 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-neutral-100 border border-neutral-200">
                      <div className="text-[10px] text-neutral-600 font-semibold uppercase">Dup in File</div>
                      <div className="text-base font-bold text-neutral-700">
                        {importPreviewData.summary?.duplicateInFile || 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                      <div className="text-[10px] text-rose-700 font-semibold uppercase">Invalid Number</div>
                      <div className="text-base font-bold text-rose-800">
                        {importPreviewData.summary?.invalidNumbers || 0}
                      </div>
                    </div>
                  </div>

                  {/* Preview Table */}
                  <div className="border border-[#E5E7EB] rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-[#F4F5F7] border-b border-[#E5E7EB] text-[#71717A] uppercase font-semibold text-[10px] sticky top-0">
                        <tr>
                          <th className="p-2">Row</th>
                          <th className="p-2">Name</th>
                          <th className="p-2">Phone</th>
                          <th className="p-2">Company</th>
                          <th className="p-2">Detected Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {importPreviewData.previewRows?.map((row: any) => (
                          <tr key={row.row} className="hover:bg-neutral-50">
                            <td className="p-2 text-neutral-400 font-mono">{row.row}</td>
                            <td className="p-2 font-semibold text-neutral-900">{row.rawName}</td>
                            <td className="p-2 font-mono text-neutral-600">{row.normalizedPhone || row.rawPhone}</td>
                            <td className="p-2 text-neutral-500">{row.company || '-'}</td>
                            <td className="p-2">
                              {row.status === 'NEW_CONTACT' && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                                  New Contact
                                </span>
                              )}
                              {row.status === 'EXISTING_CONTACT' && (
                                <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 font-semibold text-[10px]" title="Will reuse master contact record">
                                  Existing Contact (Reuse)
                                </span>
                              )}
                              {row.status === 'ALREADY_IN_CAMPAIGN' && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-semibold text-[10px]">
                                  Already in This Campaign
                                </span>
                              )}
                              {row.status === 'DUPLICATE_IN_FILE' && (
                                <span className="px-2 py-0.5 rounded-md bg-neutral-200 text-neutral-700 font-semibold text-[10px]">
                                  Duplicate in Uploaded File
                                </span>
                              )}
                              {row.status === 'INVALID_NUMBER' && (
                                <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 font-semibold text-[10px]">
                                  Invalid Number
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {importError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
                      {importError}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-[#E5E7EB]">
                    <button
                      type="button"
                      onClick={() => setImportStep('upload')}
                      className="px-3.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-white font-semibold text-neutral-700 hover:bg-neutral-50"
                    >
                      Choose Different File
                    </button>
                    <button
                      type="button"
                      onClick={commitImport}
                      disabled={importLoading || !importPreviewData.summary?.validRows}
                      className="px-5 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-bold flex items-center gap-2 shadow-xs disabled:opacity-50"
                    >
                      {importLoading ? <RotateCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      <span>Commit Import ({importPreviewData.summary?.validRows || 0} Contacts)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Summary */}
              {importStep === 'summary' && importSummaryResult && (
                <div className="space-y-4 text-center py-4">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-neutral-900">Import Processed Successfully</h4>
                    <p className="text-neutral-500 text-xs mt-1">
                      Added {importSummaryResult.importedCount || 0} new contacts, reused {importSummaryResult.reusedCount || 0} existing contacts without duplication.
                    </p>
                  </div>

                  <div className="flex justify-center pt-3">
                    <button
                      type="button"
                      onClick={resetImportModal}
                      className="px-5 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-bold"
                    >
                      Done & View Leads
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
