'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  RotateCw,
  Flame,
  Sun,
  Snowflake,
  Clock,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  HelpCircle,
  Building2,
  MapPin,
  Check,
  Brain,
  Edit2,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  ModalFooter,
  TableSkeleton,
  Textarea,
  useToast,
} from '@/components/ui';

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

export function ContextualLeadsView({
  agentId,
  campaignId,
}: ContextualLeadsViewProps) {
  const { toast } = useToast();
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

      const url = campaignId
        ? `/api/campaigns/${campaignId}/leads?${params.toString()}`
        : `/api/leads?${params.toString()}`;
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

  const handleSaveTemperature = async () => {
    if (!editTempLead || !campaignId) return;
    try {
      setUpdatingTemp(true);
      const res = await fetch(
        `/api/campaigns/${campaignId}/leads/${editTempLead.id}/temperature`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            temperature: newTemp,
            reason: tempReason.trim() || 'Manual sales manager adjustment',
          }),
        }
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update temperature');
      }

      toast.success('Lead temperature updated');
      setEditTempLead(null);
      setTempReason('');
      await fetchLeads();
    } catch (err: any) {
      toast.error(err.message || 'Error updating temperature');
    } finally {
      setUpdatingTemp(false);
    }
  };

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
      toast.success('Contacts imported successfully');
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
    void columnMapping;
    void importFile;
  };

  const renderTemperatureBadge = (temp?: string, interactive = false, lead?: Lead) => {
    const t = (temp || 'UNCLASSIFIED').toUpperCase();
    let badge = (
      <Badge variant="neutral" icon={<HelpCircle className="w-2.5 h-2.5" />}>
        UNCLASSIFIED
      </Badge>
    );

    if (t === 'HOT' || t === 'HOT LEAD') {
      badge = (
        <Badge variant="orange" icon={<Flame className="w-2.5 h-2.5" />}>
          HOT LEAD
        </Badge>
      );
    } else if (t === 'WARM' || t === 'WARM LEAD') {
      badge = (
        <Badge variant="warning" icon={<Sun className="w-2.5 h-2.5" />}>
          WARM LEAD
        </Badge>
      );
    } else if (t === 'COLD' || t === 'COLD LEAD') {
      badge = (
        <Badge variant="info" icon={<Snowflake className="w-2.5 h-2.5" />}>
          COLD LEAD
        </Badge>
      );
    }

    if (interactive && lead && campaignId) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setEditTempLead(lead);
            setNewTemp((lead.lead_temperature || 'HOT') as LeadTemperature);
          }}
          className="cursor-pointer hover:opacity-85 transition-opacity"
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
      {/* KPI Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <Card padding="sm" className="space-y-0.5">
            <div className="text-[10px] text-[#71717A] font-semibold uppercase">
              Total Leads
            </div>
            <div className="text-xl font-bold text-[#18181B]">
              {summary.totalLeads}
            </div>
          </Card>
          <Card padding="sm" className="space-y-0.5">
            <div className="text-[10px] text-[#71717A] font-semibold uppercase">
              AI Analyzed
            </div>
            <div className="text-xl font-bold text-[#2563EB]">
              {summary.totalAnalyzed}
            </div>
          </Card>
          <Card padding="sm" className="border-[#FED7AA] space-y-0.5">
            <div className="text-[10px] text-[#C2410C] font-semibold uppercase flex items-center gap-1">
              <Flame className="w-3 h-3 text-[#EA580C]" />
              HOT Leads
            </div>
            <div className="text-xl font-bold text-[#EA580C]">
              {summary.hotLeads}
            </div>
          </Card>
          <Card padding="sm" className="border-[#FDE68A] space-y-0.5">
            <div className="text-[10px] text-[#B45309] font-semibold uppercase flex items-center gap-1">
              <Sun className="w-3 h-3 text-[#D97706]" />
              WARM Leads
            </div>
            <div className="text-xl font-bold text-[#D97706]">
              {summary.warmLeads}
            </div>
          </Card>
          <Card padding="sm" className="border-[#BFDBFE] space-y-0.5">
            <div className="text-[10px] text-[#1D4ED8] font-semibold uppercase flex items-center gap-1">
              <Snowflake className="w-3 h-3 text-[#2563EB]" />
              COLD Leads
            </div>
            <div className="text-xl font-bold text-[#2563EB]">
              {summary.coldLeads}
            </div>
          </Card>
          <Card padding="sm" className="border-[#BBF7D0] space-y-0.5">
            <div className="text-[10px] text-[#15803D] font-semibold uppercase">
              Qualified Ratio
            </div>
            <div className="text-xl font-bold text-[#16A34A]">
              {summary.totalLeads > 0
                ? `${Math.round((summary.qualifiedLeads / summary.totalLeads) * 100)}%`
                : '0%'}
            </div>
          </Card>
          <Card padding="sm" className="space-y-0.5">
            <div className="text-[10px] text-[#71717A] font-semibold uppercase">
              Pending Queued
            </div>
            <div className="text-xl font-bold text-[#18181B]">
              {summary.pendingLeads}
            </div>
          </Card>
        </div>
      )}

      {/* Controls Bar */}
      <Card padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-64">
            <Input
              type="text"
              placeholder="Search name, phone, company, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="w-3.5 h-3.5" />}
            />
          </div>

          <div className="flex items-center gap-1 bg-[#F4F4F5] p-1 rounded-xl border border-[#E4E4E7] text-[11px] font-semibold overflow-x-auto">
            {['ALL', 'HOT', 'WARM', 'COLD', 'UNCLASSIFIED'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTemperatureFilter(t)}
                className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
                  temperatureFilter === t
                    ? 'bg-[#EA580C] text-white shadow-xs'
                    : 'text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#F4F4F5] p-1 rounded-xl border border-[#E4E4E7] text-[11px] font-semibold">
            {['ALL', 'QUALIFIED'].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQualifiedFilter(q)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  qualifiedFilter === q
                    ? 'bg-[#18181B] text-white shadow-xs'
                    : 'text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                {q === 'ALL' ? 'All Leads' : 'Qualified Only'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {campaignId && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setImportStep('upload');
                setImportModalOpen(true);
              }}
              leftIcon={<Upload className="w-3.5 h-3.5" />}
            >
              Import Contacts
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={fetchLeads}
            title="Refresh Leads"
            leftIcon={
              <RotateCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#EA580C]' : ''}`}
              />
            }
          >
            Refresh
          </Button>
        </div>
      </Card>

      {/* Leads Table */}
      {loading ? (
        <TableSkeleton rows={6} cols={8} />
      ) : leads.length === 0 ? (
        <EmptyState
          icon={<Brain className="w-5 h-5" />}
          title="No matching leads found"
          description="Upload contacts or run outbound campaign dispatches to trigger AI lead generation."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#E4E4E7] overflow-hidden shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[#71717A] uppercase font-semibold text-[11px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Customer / Company</th>
                  <th className="py-3 px-4">Phone (E.164)</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">AI Temperature</th>
                  <th className="py-3 px-4">Confidence</th>
                  <th className="py-3 px-4">Recommended Action</th>
                  <th className="py-3 px-4">Follow-up</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#FAFAFA] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#18181B]">
                        {lead.full_name}
                      </div>
                      {lead.company && (
                        <div className="text-[11px] text-[#71717A] flex items-center gap-1 mt-0.5">
                          <Building2 className="w-2.5 h-2.5" />
                          <span>{lead.company}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#71717A]">
                      {lead.maskedPhone || lead.phone_e164}
                    </td>
                    <td className="py-3 px-4 text-[#71717A] text-[11px]">
                      {lead.location ? (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#71717A]" />
                          {lead.location}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {renderTemperatureBadge(lead.lead_temperature, true, lead)}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#18181B]">
                      {lead.ai_confidence !== null && lead.ai_confidence !== undefined
                        ? `${Math.round(parseFloat(String(lead.ai_confidence)) * 100)}%`
                        : '—'}
                    </td>
                    <td className="py-3 px-4 max-w-xs truncate text-[11px] text-[#18181B]">
                      {lead.recommended_next_action || (
                        <span className="text-[#71717A] italic">
                          Pending analysis
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {lead.follow_up_required ? (
                        <Badge variant="error" icon={<Clock className="w-2.5 h-2.5" />}>
                          REQUIRED
                        </Badge>
                      ) : (
                        <span className="text-[#71717A] text-[11px]">None</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedLead(lead)}
                        className="h-7 px-2.5 text-[11px]"
                      >
                        Intelligence
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Temperature Edit Modal */}
      <Modal
        open={Boolean(editTempLead)}
        onClose={() => setEditTempLead(null)}
        size="sm"
        title={
          <span className="inline-flex items-center gap-2">
            <Edit2 className="w-4 h-4 text-[#EA580C]" />
            <span>Update Lead Temperature</span>
          </span>
        }
        contentClassName="space-y-4 text-xs"
      >
        {editTempLead && (
          <>
            <div>
              <span className="text-[#71717A]">Contact:</span>{' '}
              <strong className="text-[#18181B]">{editTempLead.full_name}</strong>{' '}
              <span className="font-mono text-[#71717A]">
                ({editTempLead.maskedPhone || editTempLead.phone_e164})
              </span>
            </div>

            <div>
              <label className="block font-semibold text-[#18181B] mb-1.5">
                Select New Temperature:
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['HOT', 'WARM', 'COLD', 'UNCLASSIFIED'] as LeadTemperature[]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewTemp(t)}
                      className={`p-2 rounded-xl text-center font-bold text-[11px] border transition-all ${
                        newTemp === t
                          ? t === 'HOT'
                            ? 'bg-[#FFF7ED] border-[#EA580C] text-[#C2410C]'
                            : t === 'WARM'
                            ? 'bg-[#FFFBEB] border-[#D97706] text-[#B45309]'
                            : t === 'COLD'
                            ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                            : 'bg-[#F4F4F5] border-[#18181B] text-[#18181B]'
                          : 'bg-white border-[#E4E4E7] text-[#71717A] hover:bg-[#FAFAFA]'
                      }`}
                    >
                      {t}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#18181B] mb-1">
                Reason for Adjustment (Audit Log):
              </label>
              <Textarea
                rows={2}
                value={tempReason}
                onChange={(e) => setTempReason(e.target.value)}
                placeholder="e.g., Customer confirmed budget on WhatsApp callback..."
              />
            </div>

            <ModalFooter className="-mx-5 -mb-5 mt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditTempLead(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveTemperature}
                loading={updatingTemp}
                leftIcon={<Check className="w-3.5 h-3.5" />}
              >
                Save Temperature
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>

      {/* Lead Intelligence Full Profile Modal */}
      <Modal
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        size="lg"
        title={
          selectedLead ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span>{selectedLead.full_name}</span>
              {renderTemperatureBadge(selectedLead.lead_temperature)}
            </div>
          ) : undefined
        }
        description={
          selectedLead
            ? `${selectedLead.maskedPhone || selectedLead.phone_e164}${
                selectedLead.email ? ` • ${selectedLead.email}` : ''
              }`
            : undefined
        }
        contentClassName="space-y-4 text-xs"
      >
        {selectedLead && (
          <>
            <div className="p-3.5 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] space-y-1.5">
              <div className="text-[11px] font-semibold text-[#C2410C] uppercase flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#EA580C]" />
                Recommended Sales Action
              </div>
              <div className="text-xs text-[#18181B] font-medium">
                {selectedLead.recommended_next_action ||
                  'No immediate action recorded.'}
              </div>
              {selectedLead.ai_analysis?.sales?.follow_up_notes && (
                <div className="text-[11px] text-[#C2410C] pt-1 border-t border-[#FED7AA]">
                  <strong>Notes:</strong>{' '}
                  {selectedLead.ai_analysis.sales.follow_up_notes}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-1">
                <span className="text-[10px] text-[#71717A] font-semibold uppercase">
                  Company &amp; Location
                </span>
                <div className="font-semibold text-[#18181B]">
                  {selectedLead.company || 'Not Specified'}
                </div>
                <div className="text-[#71717A] text-[11px]">
                  {selectedLead.location || 'Location on file'}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-1">
                <span className="text-[10px] text-[#71717A] font-semibold uppercase">
                  Confidence &amp; Qualified
                </span>
                <div className="font-semibold text-[#18181B]">
                  {selectedLead.ai_confidence
                    ? `${Math.round(parseFloat(String(selectedLead.ai_confidence)) * 100)}% Confidence`
                    : 'Unrated'}
                </div>
                <div className="text-[#16A34A] text-[11px] font-medium">
                  {selectedLead.qualification_status}
                </div>
              </div>
            </div>

            {selectedLead.call_summary ||
            selectedLead.ai_analysis?.conversation_analysis?.summary ||
            selectedLead.ai_analysis?.summary ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#18181B] text-xs flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
                    Call History AI Analysis &amp; Narrative Summary
                  </span>
                  {selectedLead.latest_call_status && (
                    <Badge variant="neutral">
                      Call: {selectedLead.latest_call_status}
                    </Badge>
                  )}
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] text-[#18181B] leading-relaxed text-[11px]">
                  {selectedLead.call_summary ||
                    selectedLead.ai_analysis?.conversation_analysis?.summary ||
                    selectedLead.ai_analysis?.summary}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-[11px] text-[#71717A] italic">
                No call transcript analysis available yet for this prospect.
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-1">
                <div className="font-semibold text-[#15803D] text-[10px] uppercase">
                  Buying Signals
                </div>
                {selectedLead.ai_analysis?.conversation_analysis?.buying_signals
                  ?.length > 0 ? (
                  <ul className="list-disc list-inside space-y-0.5 text-[#15803D] text-[11px]">
                    {selectedLead.ai_analysis.conversation_analysis.buying_signals.map(
                      (sig: string, i: number) => (
                        <li key={i}>{sig}</li>
                      )
                    )}
                  </ul>
                ) : (
                  <span className="text-[#71717A] italic text-[11px]">
                    None detected
                  </span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-1">
                <div className="font-semibold text-[#B91C1C] text-[10px] uppercase">
                  Key Objections
                </div>
                {(
                  selectedLead.ai_analysis?.conversation_analysis?.key_objections ||
                  selectedLead.ai_analysis?.conversation_analysis?.objections
                )?.length > 0 ? (
                  <ul className="list-disc list-inside space-y-0.5 text-[#B91C1C] text-[11px]">
                    {(
                      selectedLead.ai_analysis.conversation_analysis
                        .key_objections ||
                      selectedLead.ai_analysis.conversation_analysis.objections
                    ).map((obj: string, i: number) => (
                      <li key={i}>{obj}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-[#71717A] italic text-[11px]">
                    None detected
                  </span>
                )}
              </div>
            </div>
          </>
        )}
      </Modal>

      {/* Excel & CSV Drag-and-Drop Contact Import Modal */}
      <Modal
        open={importModalOpen}
        onClose={resetImportModal}
        size="lg"
        title={
          <span className="inline-flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#EA580C]" />
            <span>
              {importStep === 'upload' &&
                'Import Campaign Contacts (Excel / CSV)'}
              {importStep === 'preview' &&
                'Import Validation & Duplicate Preview'}
              {importStep === 'summary' && 'Import Complete Summary'}
            </span>
          </span>
        }
        contentClassName="space-y-4 text-xs"
      >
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
                  ? 'border-[#EA580C] bg-[#FFF7ED]'
                  : 'border-[#E4E4E7] hover:border-[#EA580C] bg-[#FAFAFA]'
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
              <Upload className="w-8 h-8 text-[#EA580C] mx-auto mb-2" />
              <div className="font-semibold text-sm text-[#18181B]">
                Drag and drop your file here, or browse
              </div>
              <p className="text-[11px] text-[#71717A] mt-1">
                Supports XLSX, XLS, and CSV files
              </p>
            </div>

            <div className="p-3.5 bg-[#FAFAFA] rounded-xl border border-[#E4E4E7] text-[11px] text-[#71717A] space-y-1">
              <div className="font-semibold text-[#18181B]">
                Supported columns:
              </div>
              <div>
                • <strong>Customer Name:</strong> name, full_name, customer_name
              </div>
              <div>
                • <strong>Phone Number:</strong> phone, mobile, contact
                (normalized to +91XXXXXXXXXX)
              </div>
              <div>
                • <strong>Email, Company, Location:</strong> optional CRM
                attributes
              </div>
              <div>
                • <strong>Custom Variables:</strong> any additional columns are
                preserved
              </div>
            </div>

            {importLoading && (
              <div className="flex items-center justify-center gap-2 text-[#71717A] py-3">
                <RotateCw className="w-4 h-4 animate-spin text-[#EA580C]" />
                <span>Parsing workbook and checking duplicate records...</span>
              </div>
            )}

            {importError && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]">
                {importError}
              </div>
            )}
          </div>
        )}

        {importStep === 'preview' && importPreviewData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
                <div className="text-[10px] text-[#15803D] font-semibold uppercase">
                  New Contacts
                </div>
                <div className="text-base font-bold text-[#15803D]">
                  {importPreviewData.summary?.newContacts || 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
                <div className="text-[10px] text-[#1D4ED8] font-semibold uppercase">
                  Existing
                </div>
                <div className="text-base font-bold text-[#1D4ED8]">
                  {importPreviewData.summary?.existingContacts || 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                <div className="text-[10px] text-[#B45309] font-semibold uppercase">
                  In Campaign
                </div>
                <div className="text-base font-bold text-[#B45309]">
                  {importPreviewData.summary?.alreadyInCampaign || 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                <div className="text-[10px] text-[#71717A] font-semibold uppercase">
                  Dup in File
                </div>
                <div className="text-base font-bold text-[#18181B]">
                  {importPreviewData.summary?.duplicateInFile || 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
                <div className="text-[10px] text-[#B91C1C] font-semibold uppercase">
                  Invalid
                </div>
                <div className="text-base font-bold text-[#B91C1C]">
                  {importPreviewData.summary?.invalidNumbers || 0}
                </div>
              </div>
            </div>

            <div className="border border-[#E4E4E7] rounded-xl overflow-hidden max-h-60 overflow-y-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[#71717A] uppercase font-semibold text-[10px] sticky top-0">
                  <tr>
                    <th className="p-2">Row</th>
                    <th className="p-2">Name</th>
                    <th className="p-2">Phone</th>
                    <th className="p-2">Company</th>
                    <th className="p-2">Detected Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {importPreviewData.previewRows?.map((row: any) => (
                    <tr key={row.row} className="hover:bg-[#FAFAFA]">
                      <td className="p-2 text-[#71717A] font-mono">{row.row}</td>
                      <td className="p-2 font-semibold text-[#18181B]">
                        {row.rawName}
                      </td>
                      <td className="p-2 font-mono text-[#71717A]">
                        {row.normalizedPhone || row.rawPhone}
                      </td>
                      <td className="p-2 text-[#71717A]">
                        {row.company || '—'}
                      </td>
                      <td className="p-2">
                        {row.status === 'NEW_CONTACT' && (
                          <Badge variant="success">New Contact</Badge>
                        )}
                        {row.status === 'EXISTING_CONTACT' && (
                          <Badge variant="info">Existing (Reuse)</Badge>
                        )}
                        {row.status === 'ALREADY_IN_CAMPAIGN' && (
                          <Badge variant="warning">Already in Campaign</Badge>
                        )}
                        {row.status === 'DUPLICATE_IN_FILE' && (
                          <Badge variant="neutral">Duplicate in File</Badge>
                        )}
                        {row.status === 'INVALID_NUMBER' && (
                          <Badge variant="error">Invalid Number</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {importError && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]">
                {importError}
              </div>
            )}

            <ModalFooter className="-mx-5 -mb-5 mt-4 justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setImportStep('upload')}
              >
                Choose Different File
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={commitImport}
                loading={importLoading}
                disabled={!importPreviewData.summary?.validRows}
                leftIcon={<Check className="w-3.5 h-3.5" />}
              >
                Commit Import ({importPreviewData.summary?.validRows || 0} Contacts)
              </Button>
            </ModalFooter>
          </div>
        )}

        {importStep === 'summary' && importSummaryResult && (
          <div className="space-y-4 text-center py-4">
            <div className="w-12 h-12 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-semibold text-[#18181B]">
                Import Processed Successfully
              </h4>
              <p className="text-[#71717A] text-xs mt-1">
                Added {importSummaryResult.importedCount || 0} new contacts, reused{' '}
                {importSummaryResult.reusedCount || 0} existing contacts without
                duplication.
              </p>
            </div>

            <div className="flex justify-center pt-3">
              <Button variant="primary" size="sm" onClick={resetImportModal}>
                Done &amp; View Leads
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
