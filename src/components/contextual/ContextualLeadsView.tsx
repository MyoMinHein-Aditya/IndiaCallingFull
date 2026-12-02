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
            <div className="text-[11px] text-[#6E6556] font-medium">
              Total Leads
            </div>
            <div className="text-xl font-bold text-[#17150F]">
              {summary.totalLeads}
            </div>
          </Card>
          <Card padding="sm" className="space-y-0.5">
            <div className="text-[11px] text-[#6E6556] font-medium">
              AI Analyzed
            </div>
            <div className="text-xl font-bold text-[#2F5E8C]">
              {summary.totalAnalyzed}
            </div>
          </Card>
          <Card padding="sm" className="border-[#FCD9B6] space-y-0.5">
            <div className="text-[11px] text-[#C24D00] font-medium flex items-center gap-1">
              <Flame className="w-3 h-3 text-[#E65C00]" />
              HOT Leads
            </div>
            <div className="text-xl font-bold text-[#E65C00]">
              {summary.hotLeads}
            </div>
          </Card>
          <Card padding="sm" className="border-[#F2D9A6] space-y-0.5">
            <div className="text-[11px] text-[#8F5300] font-medium flex items-center gap-1">
              <Sun className="w-3 h-3 text-[#B26A00]" />
              WARM Leads
            </div>
            <div className="text-xl font-bold text-[#B26A00]">
              {summary.warmLeads}
            </div>
          </Card>
          <Card padding="sm" className="border-[#C9D8E8] space-y-0.5">
            <div className="text-[11px] text-[#2F5E8C] font-medium flex items-center gap-1">
              <Snowflake className="w-3 h-3 text-[#2F5E8C]" />
              COLD Leads
            </div>
            <div className="text-xl font-bold text-[#2F5E8C]">
              {summary.coldLeads}
            </div>
          </Card>
          <Card padding="sm" className="border-[#C7E8D0] space-y-0.5">
            <div className="text-[11px] text-[#0F7240] font-medium">
              Qualified Ratio
            </div>
            <div className="text-xl font-bold text-[#138A4B]">
              {summary.totalLeads > 0
                ? `${Math.round((summary.qualifiedLeads / summary.totalLeads) * 100)}%`
                : '0%'}
            </div>
          </Card>
          <Card padding="sm" className="space-y-0.5">
            <div className="text-[11px] text-[#6E6556] font-medium">
              Pending Queued
            </div>
            <div className="text-xl font-bold text-[#17150F]">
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

          <div className="flex items-center gap-1 bg-[#F5F1E8] p-1 rounded-xl border border-[#E6DFD1] text-[11px] font-semibold overflow-x-auto">
            {['ALL', 'HOT', 'WARM', 'COLD', 'UNCLASSIFIED'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTemperatureFilter(t)}
                className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
                  temperatureFilter === t
                    ? 'bg-[#E65C00] text-[#FFFDF8] shadow-xs'
                    : 'text-[#6E6556] hover:text-[#17150F]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#F5F1E8] p-1 rounded-xl border border-[#E6DFD1] text-[11px] font-semibold">
            {['ALL', 'QUALIFIED'].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQualifiedFilter(q)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  qualifiedFilter === q
                    ? 'bg-[#17150F] text-[#FFFDF8] shadow-xs'
                    : 'text-[#6E6556] hover:text-[#17150F]'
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
                className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin text-[#E65C00]' : ''}`}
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
        <div className="bg-[#FFFDF8] rounded-2xl border border-[#E6DFD1] overflow-hidden shadow-[0_1px_2px_rgba(23,21,15,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F0] border-b border-[#E6DFD1] text-[#6E6556] font-medium text-xs">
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
              <tbody className="divide-y divide-[#E6DFD1]">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#FAF7F0] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#17150F]">
                        {lead.full_name}
                      </div>
                      {lead.company && (
                        <div className="text-[11px] text-[#6E6556] flex items-center gap-1 mt-0.5">
                          <Building2 className="w-2.5 h-2.5" />
                          <span>{lead.company}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#6E6556]">
                      {lead.maskedPhone || lead.phone_e164}
                    </td>
                    <td className="py-3 px-4 text-[#6E6556] text-[11px]">
                      {lead.location ? (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#6E6556]" />
                          {lead.location}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {renderTemperatureBadge(lead.lead_temperature, true, lead)}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#17150F]">
                      {lead.ai_confidence !== null && lead.ai_confidence !== undefined
                        ? `${Math.round(parseFloat(String(lead.ai_confidence)) * 100)}%`
                        : '—'}
                    </td>
                    <td className="py-3 px-4 max-w-xs truncate text-[11px] text-[#17150F]">
                      {lead.recommended_next_action || (
                        <span className="text-[#6E6556] italic">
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
                        <span className="text-[#6E6556] text-[11px]">None</span>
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
            <Edit2 className="w-4 h-4 text-[#E65C00]" />
            <span>Update Lead Temperature</span>
          </span>
        }
        contentClassName="space-y-4 text-xs"
      >
        {editTempLead && (
          <>
            <div>
              <span className="text-[#6E6556]">Contact:</span>{' '}
              <strong className="text-[#17150F]">{editTempLead.full_name}</strong>{' '}
              <span className="font-mono text-[#6E6556]">
                ({editTempLead.maskedPhone || editTempLead.phone_e164})
              </span>
            </div>

            <div>
              <label className="block font-semibold text-[#17150F] mb-1.5">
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
                            ? 'bg-[#FFF4E8] border-[#E65C00] text-[#C24D00]'
                            : t === 'WARM'
                            ? 'bg-[#FFF7E6] border-[#B26A00] text-[#8F5300]'
                            : t === 'COLD'
                            ? 'bg-[#EEF3F8] border-[#2F5E8C] text-[#2F5E8C]'
                            : 'bg-[#F5F1E8] border-[#17150F] text-[#17150F]'
                          : 'bg-[#FFFDF8] border-[#E6DFD1] text-[#6E6556] hover:bg-[#FAF7F0]'
                      }`}
                    >
                      {t}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#17150F] mb-1">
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
                selectedLead.email ? `, ${selectedLead.email}` : ''
              }`
            : undefined
        }
        contentClassName="space-y-4 text-xs"
      >
        {selectedLead && (
          <>
            <div className="p-3.5 rounded-2xl bg-[#FFF4E8] border border-[#FCD9B6] space-y-1.5">
              <div className="text-[11px] font-semibold text-[#C24D00] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#E65C00]" />
                Recommended Sales Action
              </div>
              <div className="text-xs text-[#17150F] font-medium">
                {selectedLead.recommended_next_action ||
                  'No immediate action recorded.'}
              </div>
              {selectedLead.ai_analysis?.sales?.follow_up_notes && (
                <div className="text-[11px] text-[#C24D00] pt-1 border-t border-[#FCD9B6]">
                  <strong>Notes:</strong>{' '}
                  {selectedLead.ai_analysis.sales.follow_up_notes}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#FAF7F0] border border-[#E6DFD1] space-y-1">
                <span className="text-[11px] text-[#6E6556] font-medium">
                  Company &amp; Location
                </span>
                <div className="font-semibold text-[#17150F]">
                  {selectedLead.company || 'Not Specified'}
                </div>
                <div className="text-[#6E6556] text-[11px]">
                  {selectedLead.location || 'Location on file'}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF7F0] border border-[#E6DFD1] space-y-1">
                <span className="text-[11px] text-[#6E6556] font-medium">
                  Confidence &amp; Qualified
                </span>
                <div className="font-semibold text-[#17150F]">
                  {selectedLead.ai_confidence
                    ? `${Math.round(parseFloat(String(selectedLead.ai_confidence)) * 100)}% Confidence`
                    : 'Unrated'}
                </div>
                <div className="text-[#138A4B] text-[11px] font-medium">
                  {selectedLead.qualification_status}
                </div>
              </div>
            </div>

            {selectedLead.call_summary ||
            selectedLead.ai_analysis?.conversation_analysis?.summary ||
            selectedLead.ai_analysis?.summary ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#17150F] text-xs flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#E65C00]" />
                    Call History AI Analysis &amp; Narrative Summary
                  </span>
                  {selectedLead.latest_call_status && (
                    <Badge variant="neutral">
                      Call: {selectedLead.latest_call_status}
                    </Badge>
                  )}
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF7F0] border border-[#E6DFD1] text-[#17150F] leading-relaxed text-[11px]">
                  {selectedLead.call_summary ||
                    selectedLead.ai_analysis?.conversation_analysis?.summary ||
                    selectedLead.ai_analysis?.summary}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] text-[11px] text-[#6E6556] italic">
                No call transcript analysis available yet for this prospect.
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#EEF7EF] border border-[#C7E8D0] space-y-1">
                <div className="font-semibold text-[#0F7240] text-[10px]">
                  Buying Signals
                </div>
                {selectedLead.ai_analysis?.conversation_analysis?.buying_signals
                  ?.length > 0 ? (
                  <ul className="list-disc list-inside space-y-0.5 text-[#0F7240] text-[11px]">
                    {selectedLead.ai_analysis.conversation_analysis.buying_signals.map(
                      (sig: string, i: number) => (
                        <li key={i}>{sig}</li>
                      )
                    )}
                  </ul>
                ) : (
                  <span className="text-[#6E6556] italic text-[11px]">
                    None detected
                  </span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] space-y-1">
                <div className="font-semibold text-[#A61F1F] text-[10px]">
                  Key Objections
                </div>
                {(
                  selectedLead.ai_analysis?.conversation_analysis?.key_objections ||
                  selectedLead.ai_analysis?.conversation_analysis?.objections
                )?.length > 0 ? (
                  <ul className="list-disc list-inside space-y-0.5 text-[#A61F1F] text-[11px]">
                    {(
                      selectedLead.ai_analysis.conversation_analysis
                        .key_objections ||
                      selectedLead.ai_analysis.conversation_analysis.objections
                    ).map((obj: string, i: number) => (
                      <li key={i}>{obj}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-[#6E6556] italic text-[11px]">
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
            <FileSpreadsheet className="w-4 h-4 text-[#E65C00]" />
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
                  ? 'border-[#E65C00] bg-[#FFF4E8]'
                  : 'border-[#E6DFD1] hover:border-[#E65C00] bg-[#FAF7F0]'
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
              <Upload className="w-8 h-8 text-[#E65C00] mx-auto mb-2" />
              <div className="font-semibold text-sm text-[#17150F]">
                Drag and drop your file here, or browse
              </div>
              <p className="text-[11px] text-[#6E6556] mt-1">
                Supports XLSX, XLS, and CSV files
              </p>
            </div>

            <div className="p-3.5 bg-[#FAF7F0] rounded-xl border border-[#E6DFD1] text-[11px] text-[#6E6556] space-y-1">
              <div className="font-semibold text-[#17150F]">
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
              <div className="flex items-center justify-center gap-2 text-[#6E6556] py-3">
                <RotateCw className="w-4 h-4 motion-safe:animate-spin text-[#E65C00]" />
                <span>Parsing workbook and checking duplicate records...</span>
              </div>
            )}

            {importError && (
              <div className="p-3 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F]">
                {importError}
              </div>
            )}
          </div>
        )}

        {importStep === 'preview' && importPreviewData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#EEF7EF] border border-[#C7E8D0]">
                <div className="text-[11px] text-[#0F7240] font-medium">
                  New Contacts
                </div>
                <div className="text-base font-bold text-[#0F7240]">
                  {importPreviewData.summary?.newContacts || 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EEF3F8] border border-[#C9D8E8]">
                <div className="text-[11px] text-[#2F5E8C] font-medium">
                  Existing
                </div>
                <div className="text-base font-bold text-[#2F5E8C]">
                  {importPreviewData.summary?.existingContacts || 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FFF7E6] border border-[#F2D9A6]">
                <div className="text-[11px] text-[#8F5300] font-medium">
                  In Campaign
                </div>
                <div className="text-base font-bold text-[#8F5300]">
                  {importPreviewData.summary?.alreadyInCampaign || 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1]">
                <div className="text-[11px] text-[#6E6556] font-medium">
                  Dup in File
                </div>
                <div className="text-base font-bold text-[#17150F]">
                  {importPreviewData.summary?.duplicateInFile || 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2]">
                <div className="text-[11px] text-[#A61F1F] font-medium">
                  Invalid
                </div>
                <div className="text-base font-bold text-[#A61F1F]">
                  {importPreviewData.summary?.invalidNumbers || 0}
                </div>
              </div>
            </div>

            <div className="border border-[#E6DFD1] rounded-xl overflow-hidden max-h-60 overflow-y-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-[#FAF7F0] border-b border-[#E6DFD1] text-[#6E6556] font-medium text-xs sticky top-0">
                  <tr>
                    <th className="p-2">Row</th>
                    <th className="p-2">Name</th>
                    <th className="p-2">Phone</th>
                    <th className="p-2">Company</th>
                    <th className="p-2">Detected Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DFD1]">
                  {importPreviewData.previewRows?.map((row: any) => (
                    <tr key={row.row} className="hover:bg-[#FAF7F0]">
                      <td className="p-2 text-[#6E6556] font-mono">{row.row}</td>
                      <td className="p-2 font-semibold text-[#17150F]">
                        {row.rawName}
                      </td>
                      <td className="p-2 font-mono text-[#6E6556]">
                        {row.normalizedPhone || row.rawPhone}
                      </td>
                      <td className="p-2 text-[#6E6556]">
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
              <div className="p-3 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F]">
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
            <div className="w-12 h-12 rounded-full bg-[#EEF7EF] border border-[#C7E8D0] text-[#138A4B] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-semibold text-[#17150F]">
                Import Processed Successfully
              </h4>
              <p className="text-[#6E6556] text-xs mt-1">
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
