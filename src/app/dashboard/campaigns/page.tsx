'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import * as XLSX from 'xlsx';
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
  AlertTriangle,
  X,
  Calendar,
  PhoneCall,
  Settings2,
  FileSpreadsheet,
  Upload,
  UploadCloud,
  FileText,
  TrendingUp,
  ListFilter,
  Check,
  ExternalLink,
  ShieldCheck,
  Activity,
  Layers,
  Bot,
  ArrowLeft,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { SingleCustomerCallModal } from '@/components/calling/SingleCustomerCallModal';
import { TableSkeleton } from '@/components/ui/Skeleton';

interface Campaign {
  id: string;
  name: string;
  agent_id: string;
  agent_name: string;
  primary_language?: string;
  status: 'DRAFT' | 'SCHEDULED' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  schedule_type: string;
  start_time: string | null;
  end_time: string | null;
  calling_days: string[];
  daily_start_time: string;
  daily_end_time: string;
  concurrency_limit: number;
  retry_limit: number;
  max_attempts_per_lead: number;
  retry_delay_minutes: number;
  retry_on_unanswered: boolean;
  retry_on_busy: boolean;
  total_leads: number;
  completed_leads: number;
  success_count: number;
  total_assigned_leads: number;
  completed_assigned_leads: number;
  verified_successful_calls: number;
  completion_percentage: number;
  created_at: string;
}

interface AgentOption {
  id: string;
  name: string;
  status?: string;
  sync_status?: string;
  bolna_agent_id?: string;
}

interface LeadInCampaign {
  id: string;
  full_name: string;
  phone_e164: string;
  maskedPhone: string;
  email: string | null;
  status: string;
  qualification_status: string;
  lead_temperature?: string;
  call_attempts: number;
  last_dispatched_at: string | null;
  created_at: string;
}

interface CsvPreviewRow {
  name: string;
  phone: string;
  email?: string;
  location?: string;
  company?: string;
  raw: Record<string, string>;
}

interface CsvValidationResult {
  valid: boolean;
  totalRows: number;
  previewRows: CsvPreviewRow[];
  headers: string[];
  nameColumn?: string;
  phoneColumn?: string;
  error?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseAndValidateCsv(text: string): CsvValidationResult {
  if (!text || !text.trim()) {
    return { valid: false, totalRows: 0, previewRows: [], headers: [], error: 'Spreadsheet is empty.' };
  }

  const rawLines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length < 2) {
    return {
      valid: false,
      totalRows: 0,
      previewRows: [],
      headers: [],
      error: 'Spreadsheet must contain a header row and at least one contact row.',
    };
  }

  const parseRow = (line: string): string[] => {
    const row: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' || char === "'") {
        if (inQuotes && line[i + 1] === char) {
          current += char;
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        row.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    row.push(current.trim());
    return row;
  };

  const rawHeaders = parseRow(rawLines[0]).map((h) => h.replace(/^["']|["']$/g, '').trim());
  const lowerHeaders = rawHeaders.map((h) => h.toLowerCase().replace(/[\s_-]+/g, ''));

  const nameIdx = lowerHeaders.findIndex((h) =>
    ['fullname', 'name', 'contactname', 'customername', 'prospect', 'customer', 'leadname', 'lead', 'client', 'person', 'caller', 'party'].includes(h)
  );
  const phoneIdx = lowerHeaders.findIndex((h) =>
    ['phone', 'mobile', 'phonenumber', 'contactnumber', 'cell', 'tele', 'contact', 'mobilenumber', 'phonee164', 'telephone', 'number', 'whatsapp'].includes(h)
  );
  const emailIdx = lowerHeaders.findIndex((h) => ['email', 'mail', 'emailaddress', 'emailid'].includes(h));
  const locationIdx = lowerHeaders.findIndex((h) => ['location', 'city', 'address', 'state', 'town'].includes(h));
  const companyIdx = lowerHeaders.findIndex((h) => ['company', 'organization', 'org', 'firm', 'business', 'agency'].includes(h));

  if (phoneIdx === -1) {
    return {
      valid: false,
      totalRows: rawLines.length - 1,
      previewRows: [],
      headers: rawHeaders,
      error: "Missing required column: Phone Number (e.g. 'Phone', 'Mobile', or 'Contact Number').",
    };
  }

  if (nameIdx === -1) {
    return {
      valid: false,
      totalRows: rawLines.length - 1,
      previewRows: [],
      headers: rawHeaders,
      error: "Missing required column: Customer Name (e.g. 'Name', 'Full Name', or 'Customer Name').",
    };
  }

  const dataLines = rawLines.slice(1);
  const previewRows: CsvPreviewRow[] = [];

  for (let i = 0; i < Math.min(dataLines.length, 5); i++) {
    const cols = parseRow(dataLines[i]);
    const rawMap: Record<string, string> = {};
    rawHeaders.forEach((h, idx) => {
      rawMap[h] = cols[idx] || '';
    });

    previewRows.push({
      name: cols[nameIdx] || 'Unnamed Contact',
      phone: cols[phoneIdx] || '',
      email: emailIdx !== -1 ? cols[emailIdx] : undefined,
      location: locationIdx !== -1 ? cols[locationIdx] : undefined,
      company: companyIdx !== -1 ? cols[companyIdx] : undefined,
      raw: rawMap,
    });
  }

  return {
    valid: true,
    totalRows: dataLines.length,
    previewRows,
    headers: rawHeaders,
    nameColumn: rawHeaders[nameIdx],
    phoneColumn: rawHeaders[phoneIdx],
  };
}

export default function CampaignsPage() {
  const { toast } = useToast();
  const { confirm } = useConfirm();

  // Primary contextual tabs: Campaign Overview, Campaign List, Queue & Execution, Campaign Results
  const [activeTab, setActiveTab] = useState<'overview' | 'list' | 'queue' | 'results'>('overview');

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'RUNNING' | 'SCHEDULED' | 'DRAFT' | 'COMPLETED'>('ALL');

  // Modal: Create Campaign
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createAgentId, setCreateAgentId] = useState('');
  const [createScheduleType, setCreateScheduleType] = useState<'IMMEDIATE' | 'SCHEDULED'>('IMMEDIATE');
  const [createDailyStart, setCreateDailyStart] = useState('09:00');
  const [createDailyEnd, setCreateDailyEnd] = useState('19:00');
  const [createConcurrency, setCreateConcurrency] = useState(5);
  const [createMaxAttempts, setCreateMaxAttempts] = useState(2);
  const [createRetryDelay, setCreateRetryDelay] = useState(30);
  const [createRetryUnanswered, setCreateRetryUnanswered] = useState(true);
  const [createRetryBusy, setCreateRetryBusy] = useState(true);
  const [createError, setCreateError] = useState<string | null>(null);

  // Drawer / Detail View
  const [detailCampaignId, setDetailCampaignId] = useState<string | null>(null);
  const [detailCampaign, setDetailCampaign] = useState<Campaign | null>(null);
  const [campaignLeads, setCampaignLeads] = useState<LeadInCampaign[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [detailTab, setDetailTab] = useState<'outcomes' | 'leads'>('outcomes');
  const [detailModalView, setDetailModalView] = useState<'leads' | 'upload_csv'>('leads');

  // CSV File Upload State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawCsvContent, setRawCsvContent] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [validation, setValidation] = useState<CsvValidationResult | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [singleCallModalOpen, setSingleCallModalOpen] = useState(false);
  const [importResults, setImportResults] = useState<{
    totalRows: number;
    importedCount: number;
    reusedCount: number;
    duplicateCount: number;
    failedCount: number;
    errors: Array<{ row: number; name?: string; phone?: string; error: string }>;
  } | null>(null);

  // Portal mounted state for SSR safety
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock background body scrolling when any modal is open
  useEffect(() => {
    if (detailCampaign || createModalOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [detailCampaign, createModalOpen]);

  // Global Escape key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (detailModalView === 'upload_csv' && !importingCsv) {
          setDetailModalView('leads');
        } else if (detailCampaign && !importingCsv) {
          setDetailCampaign(null);
        } else if (createModalOpen && !creating) {
          setCreateModalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [detailCampaign, createModalOpen, detailModalView, importingCsv, creating]);

  const fetchCampaigns = async () => {
    try {
      const res = await fetch('/api/campaigns');
      if (!res.ok) throw new Error('Failed to load campaigns');
      const data = await res.json();
      setCampaigns(data.campaigns || []);
    } catch (err: any) {
      setError(err.message || 'Error loading campaigns');
    }
  };

  const fetchAgents = async () => {
    try {
      const res = await fetch('/api/agents');
      if (res.ok) {
        const data = await res.json();
        const agList = data.agents || [];
        setAgents(agList);
        if (agList.length > 0) {
          setCreateAgentId((prev) => (agList.some((a: any) => a.id === prev) ? prev : agList[0].id));
        }
      }
    } catch (e) {
      console.error('Failed to load agents for campaigns', e);
    }
  };

  const reloadAll = async () => {
    setLoading(true);
    await Promise.all([fetchCampaigns(), fetchAgents()]);
    setLoading(false);
  };

  const openCreateModal = () => {
    setCreateError(null);
    if (agents.length === 0) {
      fetchAgents();
    } else if (!createAgentId && agents.length > 0) {
      setCreateAgentId(agents[0].id);
    }
    setCreateModalOpen(true);
  };

  useEffect(() => {
    reloadAll();
  }, []);

  const resetUploadState = () => {
    setSelectedFile(null);
    setRawCsvContent('');
    setUploadError(null);
    setValidation(null);
    setImportResults(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openCampaignDetails = async (campaign: Campaign) => {
    setDetailCampaignId(campaign.id);
    setDetailCampaign(campaign);
    setDetailModalView('leads');
    resetUploadState();
    try {
      setLoadingLeads(true);
      const res = await fetch(`/api/campaigns/${campaign.id}/leads`);
      if (res.ok) {
        const d = await res.json();
        setCampaignLeads(d.leads || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingLeads(false);
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName.trim()) {
      setCreateError('Campaign name is required.');
      toast.error('Campaign name is required.');
      return;
    }
    if (!createAgentId) {
      setCreateError('Please select an assigned AI Agent. If none exist, please create an agent first.');
      toast.error('Assigned AI Agent is required.');
      return;
    }

    try {
      setCreating(true);
      setCreateError(null);

      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: createName.trim(),
          agentId: createAgentId,
          scheduleType: createScheduleType,
          callingDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
          dailyStartTime: createDailyStart,
          dailyEndTime: createDailyEnd,
          concurrencyLimit: createConcurrency,
          maxAttemptsPerLead: createMaxAttempts,
          retryDelayMinutes: createRetryDelay,
          retryOnUnanswered: createRetryUnanswered,
          retryOnBusy: createRetryBusy,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create campaign');

      toast.success('Campaign created successfully.');
      setCreateModalOpen(false);
      setCreateName('');
      await fetchCampaigns();
    } catch (err: any) {
      setCreateError(err.message || 'Failed to create campaign');
      toast.error(err.message || 'Failed to create campaign');
    } finally {
      setCreating(false);
    }
  };

  const handleStartCampaign = async (campaignId: string) => {
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bypassCallingHours: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start campaign');
      toast.success(data.message || 'Campaign started');
      await fetchCampaigns();
      if (detailCampaign?.id === campaignId) {
        setDetailCampaign((prev) => (prev ? { ...prev, status: 'RUNNING' } : null));
      }
    } catch (err: any) {
      toast.error(err.message || 'Error starting campaign');
    }
  };

  const handlePauseCampaign = async (campaignId: string) => {
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/pause`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to pause campaign');
      toast.success(data.message || 'Campaign paused');
      await fetchCampaigns();
      if (detailCampaign?.id === campaignId) {
        setDetailCampaign((prev) => (prev ? { ...prev, status: 'PAUSED' } : null));
      }
    } catch (err: any) {
      toast.error(err.message || 'Error pausing campaign');
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    const ok = await confirm({
      title: 'Delete Campaign',
      message:
        'Are you sure you want to delete this campaign? Existing completed call records and leads will be retained.',
      confirmText: 'Delete Campaign',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete campaign');
      toast.success('Campaign deleted successfully');
      if (detailCampaignId === campaignId) {
        setDetailCampaignId(null);
        setDetailCampaign(null);
      }
      await fetchCampaigns();
    } catch (err: any) {
      toast.error(err.message || 'Error deleting campaign');
    }
  };

  const handleFile = async (file: File) => {
    if (!file) return;

    const fileName = file.name.toLowerCase();
    const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls');
    const isCsv =
      fileName.endsWith('.csv') ||
      file.type === 'text/csv' ||
      file.type === 'application/vnd.ms-excel' ||
      file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      file.type === 'text/plain';

    if (!isCsv && !isExcel) {
      setUploadError('Invalid file format. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.');
      setSelectedFile(null);
      setValidation(null);
      setRawCsvContent('');
      setImportResults(null);
      return;
    }

    setSelectedFile(file);
    setUploadError(null);
    setImportResults(null);

    try {
      let csvContent = '';
      if (isExcel) {
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          throw new Error('The uploaded Excel workbook contains no sheets.');
        }
        const firstSheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[firstSheetName];
        if (!sheet) {
          throw new Error(`The sheet "${firstSheetName}" is empty.`);
        }
        csvContent = XLSX.utils.sheet_to_csv(sheet);
      } else {
        csvContent = await file.text();
      }

      setRawCsvContent(csvContent);
      const res = parseAndValidateCsv(csvContent);
      setValidation(res);
      if (!res.valid) {
        setUploadError(res.error || 'Spreadsheet validation failed.');
      }
    } catch (err: any) {
      setUploadError(err.message || 'Failed to read file. Please ensure it is a valid spreadsheet.');
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleImportContacts = async () => {
    if (!detailCampaign?.id || !rawCsvContent.trim() || !validation?.valid) return;

    try {
      setImportingCsv(true);
      setUploadError(null);

      const res = await fetch(`/api/campaigns/${detailCampaign.id}/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          csvContent: rawCsvContent,
          confirmConsent: true,
          consentSource: 'CAMPAIGN_CSV_IMPORT',
          source: 'CAMPAIGN_CSV_IMPORT',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to import CSV contacts');
      }

      setImportResults({
        totalRows: data.totalRows ?? validation.totalRows,
        importedCount: data.importedCount ?? 0,
        reusedCount: data.reusedCount ?? 0,
        duplicateCount: data.duplicateCount ?? 0,
        failedCount: data.failedCount ?? 0,
        errors: data.errors || [],
      });

      toast.success(
        `Import complete: ${data.importedCount ?? 0} leads added to ${detailCampaign.name}`
      );

      // Refresh leads list for this campaign
      const leadsRes = await fetch(`/api/campaigns/${detailCampaign.id}/leads`);
      if (leadsRes.ok) {
        const leadsData = await leadsRes.json();
        setCampaignLeads(leadsData.leads || []);
      }
      // Refresh top-level campaigns list for updated counts
      await fetchCampaigns();
    } catch (err: any) {
      setUploadError(err.message || 'Error importing CSV contacts');
      toast.error(err.message || 'Error importing CSV contacts');
    } finally {
      setImportingCsv(false);
    }
  };

  const filteredCampaigns = campaigns.filter((c) => {
    const matchSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.agent_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Calculate top-level stats
  const totalCampaigns = campaigns.length;
  const runningCampaigns = campaigns.filter((c) => c.status === 'RUNNING').length;
  const totalLeadsAssigned = campaigns.reduce((acc, c) => acc + (c.total_assigned_leads || 0), 0);
  const totalCallsDone = campaigns.reduce((acc, c) => acc + (c.completed_assigned_leads || 0), 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#121214] flex items-center gap-2.5">
              <Megaphone className="w-6 h-6 text-[#FF6A00]" />
              Campaigns
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
              Outbound Dispatch
            </span>
          </div>
          <p className="text-xs text-[#71717A] mt-1">
            Create outbound campaigns, assign AI Agents, import verified lead lists, and manage sequential queue execution.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={reloadAll}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-[#121214] hover:bg-[#F4F5F7] text-xs font-semibold transition-all shadow-xs"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF6A00]' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setSingleCallModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-[#121214] text-xs font-semibold transition-all shadow-xs"
          >
            <PhoneCall className="w-3.5 h-3.5 text-[#FF6A00]" />
            <span>Single Call</span>
          </button>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold transition-all shadow-xs active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Campaign</span>
          </button>
        </div>
      </div>

      {/* CONTEXTUAL TABS (EXACTLY 4 TABS: Overview, Campaign List, Queue & Execution, Campaign Results) */}
      <div className="flex items-center gap-1.5 border-b border-[#E5E7EB] overflow-x-auto scrollbar-none pb-px">
        {[
          { key: 'overview', label: 'Campaign Overview', icon: TrendingUp },
          { key: 'list', label: `Campaign List (${campaigns.length})`, icon: ListFilter },
          { key: 'queue', label: 'Queue & Execution', icon: Activity },
          { key: 'results', label: 'Campaign Results', icon: CheckCircle2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-t-xl transition-all whitespace-nowrap border-b-2 ${
                active
                  ? 'border-[#FF6A00] text-[#FF6A00] bg-orange-50/50'
                  : 'border-transparent text-[#71717A] hover:text-[#121214] hover:bg-[#F4F5F7]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CAMPAIGN OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 shadow-xs">
              <span className="text-xs font-medium text-[#71717A]">Total Campaigns</span>
              <div className="mt-1 text-2xl font-bold text-[#121214]">{totalCampaigns}</div>
              <div className="text-[10px] text-[#71717A] mt-1">Across all campaigns</div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 shadow-xs">
              <span className="text-xs font-medium text-[#71717A]">Active Running</span>
              <div className="mt-1 text-2xl font-bold text-[#FF6A00]">{runningCampaigns}</div>
              <div className="text-[10px] text-[#71717A] mt-1">Real-time dialer active</div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 shadow-xs">
              <span className="text-xs font-medium text-[#71717A]">Assigned Leads</span>
              <div className="mt-1 text-2xl font-bold text-[#121214]">{totalLeadsAssigned}</div>
              <div className="text-[10px] text-[#71717A] mt-1">Imported for calling</div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 shadow-xs">
              <span className="text-xs font-medium text-[#71717A]">Calls Executed</span>
              <div className="mt-1 text-2xl font-bold text-emerald-700">{totalCallsDone}</div>
              <div className="text-[10px] text-[#71717A] mt-1">Processed through provider</div>
            </div>
          </div>

          {/* Quick Start / Guide Box */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-[#121214]">
                <Bot className="w-4 h-4 text-[#FF6A00]" />
                <span>AI Agent Voice Campaigns</span>
              </div>
              <p className="text-xs text-[#71717A] max-w-xl">
                Create and run automated calling campaigns directly with your selected AI Agent. Import verified contact lists, configure TRAI-compliant dialing schedules, and monitor live sequential execution.
              </p>
            </div>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-[#F4F5F7] hover:bg-[#FFF7ED] border border-[#E5E7EB] text-xs font-semibold text-[#FF6A00] whitespace-nowrap transition-colors"
            >
              + Create Campaign
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: CAMPAIGN LIST */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Search campaigns by name or agent..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:max-w-md px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#71717A] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
            />

            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E5E7EB] text-xs font-semibold">
              {(['ALL', 'RUNNING', 'DRAFT', 'COMPLETED'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st as any)}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    statusFilter === st
                      ? 'bg-[#FF6A00] text-white shadow-xs'
                      : 'text-[#71717A] hover:text-[#121214]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : filteredCampaigns.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center space-y-2">
              <Megaphone className="w-8 h-8 text-neutral-300 mx-auto" />
              <div className="text-xs font-semibold text-[#121214]">No campaigns found</div>
              <div className="text-[11px] text-[#71717A]">
                Click &ldquo;Create Campaign&rdquo; to set up your first automated voice batch.
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F5F7] border-b border-[#E5E7EB] text-[#71717A] uppercase font-semibold text-[10px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Campaign Name</th>
                      <th className="py-3 px-4">Assigned Agent</th>
                      <th className="py-3 px-4">Progress / Leads</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredCampaigns.map((camp) => (
                      <tr key={camp.id} className="hover:bg-[#F4F5F7]/50 transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#121214]">
                          <Link
                            href={`/dashboard/campaigns/${camp.id}`}
                            className="hover:text-[#FF6A00] transition-colors flex items-center gap-1.5"
                          >
                            <span>{camp.name}</span>
                            <ExternalLink className="w-3 h-3 text-neutral-400" />
                          </Link>
                        </td>
                        <td className="py-3 px-4 text-[#121214]">{camp.agent_name}</td>
                        <td className="py-3 px-4">
                          <div className="text-[11px] text-[#71717A]">
                            {camp.completed_assigned_leads || 0} / {camp.total_assigned_leads || 0} calls
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            camp.status === 'RUNNING'
                              ? 'bg-orange-50 text-[#FF6A00] border-orange-200'
                              : camp.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                          }`}>
                            {camp.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {camp.status === 'RUNNING' ? (
                              <button
                                onClick={() => handlePauseCampaign(camp.id)}
                                className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-amber-600"
                                title="Pause Campaign"
                              >
                                <Pause className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleStartCampaign(camp.id)}
                                className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-emerald-600"
                                title="Start / Resume Campaign"
                              >
                                <Play className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <Link
                              href={`/dashboard/campaigns/${camp.id}`}
                              className="px-2 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-xs font-semibold text-[#121214] flex items-center gap-1"
                            >
                              <span>View Details</span>
                            </Link>
                            <button
                              onClick={() => openCampaignDetails(camp)}
                              className="px-2 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-xs font-semibold text-[#71717A]"
                            >
                              CSV
                            </button>
                            <button
                              onClick={() => handleDeleteCampaign(camp.id)}
                              className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-rose-50 text-neutral-400 hover:text-rose-600"
                              title="Delete Campaign"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: QUEUE & EXECUTION */}
      {activeTab === 'queue' && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#FF6A00]" />
              <h3 className="text-sm font-bold text-[#121214]">Queue &amp; Rate-Limiting Execution</h3>
            </div>
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              TRAI &amp; Telecom Compliant
            </span>
          </div>

          <p className="text-xs text-[#71717A] leading-relaxed">
            The outbound scheduler strictly honors the Indian regulatory calling window (09:00 AM - 07:00 PM IST Monday through Saturday).
            Calls are dispatched in batches with concurrency limits, anti-duplicate checks, and intelligent retry delay backoff.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-xs">
              <div className="text-[10px] text-[#71717A]">Concurrency Limit</div>
              <div className="text-base font-bold text-[#121214] mt-0.5">5 Simultaneous Lines</div>
              <div className="text-[10px] text-[#71717A] mt-0.5">Per-organization safety cap</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-xs">
              <div className="text-[10px] text-[#71717A]">Duplicate Protection</div>
              <div className="text-base font-bold text-emerald-700 mt-0.5">Active E.164 De-dupe</div>
              <div className="text-[10px] text-[#71717A] mt-0.5">Zero accidental double dials</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-xs">
              <div className="text-[10px] text-[#71717A]">Retry Interval</div>
              <div className="text-base font-bold text-[#121214] mt-0.5">30 Minutes Delay</div>
              <div className="text-[10px] text-[#71717A] mt-0.5">For busy / unanswered calls</div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CAMPAIGN RESULTS */}
      {activeTab === 'results' && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#121214]">Campaign Outcomes &amp; Conversion</h3>
            <span className="text-xs text-[#71717A]">Aggregate performance metrics</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
              <div className="text-[10px] text-[#71717A]">Completed Talks</div>
              <div className="text-lg font-bold text-[#121214] mt-0.5">{totalCallsDone}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
              <div className="text-[10px] text-[#71717A]">Connected Rate</div>
              <div className="text-lg font-bold text-emerald-700 mt-0.5">
                {totalLeadsAssigned > 0 ? ((totalCallsDone / totalLeadsAssigned) * 100).toFixed(1) : '0.0'}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
              <div className="text-[10px] text-[#71717A]">Completed Campaigns</div>
              <div className="text-lg font-bold text-[#121214] mt-0.5">
                {campaigns.filter((c) => c.status === 'COMPLETED').length}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
              <div className="text-[10px] text-[#71717A]">Billing Integrity</div>
              <div className="text-lg font-bold text-[#FF6A00] mt-0.5">1:1 Per Call</div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE CAMPAIGN */}
      {mounted && createModalOpen && createPortal(
        <div
          className="fixed inset-0 top-0 right-0 bottom-0 left-0 z-[9999] bg-black/50 flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateModalOpen(false);
          }}
        >
          <div
            className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 relative z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">Create Outbound Campaign</h3>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCampaign} className="p-5 space-y-4 text-xs">
              {createError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{createError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#121214] mb-1.5">Campaign Name *</label>
                <input
                  type="text"
                  required
                  value={createName}
                  onChange={(e) => {
                    setCreateName(e.target.value);
                    if (createError) setCreateError(null);
                  }}
                  placeholder="e.g. November High-Priority Leads"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#121214] mb-1.5">Assigned AI Agent *</label>
                {agents.length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs space-y-2">
                    <p className="font-medium">No AI Voice Agents found for this organization.</p>
                    <p className="text-[11px] text-amber-700">An AI Agent is required to run outbound campaigns and conduct conversations.</p>
                    <Link
                      href="/dashboard/agents/create"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF6A00] text-white font-medium hover:bg-[#E85D00] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Create AI Agent
                    </Link>
                  </div>
                ) : (
                  <>
                    <select
                      value={createAgentId}
                      onChange={(e) => {
                        setCreateAgentId(e.target.value);
                        if (createError) setCreateError(null);
                      }}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                    >
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                    <span className="text-[10px] text-[#71717A] mt-1 block">
                      Select the AI Agent responsible for conducting calls in this campaign.
                    </span>
                  </>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                <div className="font-semibold text-[#121214]">TRAI Safe Calling Window</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-[#71717A] mb-1">Start Time (IST)</label>
                    <input
                      type="time"
                      value={createDailyStart}
                      onChange={(e) => setCreateDailyStart(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E7EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#71717A] mb-1">End Time (IST)</label>
                    <input
                      type="time"
                      value={createDailyEnd}
                      onChange={(e) => setCreateDailyEnd(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E7EB]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 font-semibold text-[#121214] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || agents.length === 0}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-2 shadow-xs disabled:opacity-50 transition-colors"
                >
                  {creating ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>Create Campaign</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* CAMPAIGN LEADS & CSV UPLOAD MODAL */}
      {mounted && detailCampaign && createPortal(
        <div
          className="fixed inset-0 top-0 right-0 bottom-0 left-0 z-[9999] bg-black/50 flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDetailCampaign(null);
              resetUploadState();
            }
          }}
        >
          <div
            className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 relative z-10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            {detailModalView === 'upload_csv' ? (
              <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDetailModalView('leads');
                      resetUploadState();
                    }}
                    className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-600 transition-colors"
                    title="Back to Campaign Leads"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-[#FF6A00]" />
                      <h3 className="text-sm font-bold text-[#121214]">Import Leads (Excel / CSV)</h3>
                    </div>
                    <p className="text-[11px] text-[#71717A]">
                      Campaign: <span className="font-medium text-[#121214]">{detailCampaign.name}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDetailCampaign(null);
                    resetUploadState();
                  }}
                  className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-[#121214]">{detailCampaign.name}</h3>
                  <p className="text-[11px] text-[#71717A]">
                    Agent: {detailCampaign.agent_name} • {campaignLeads.length} leads assigned
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      resetUploadState();
                      setDetailModalView('upload_csv');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Import Leads (Excel / CSV)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailCampaign(null);
                      resetUploadState();
                    }}
                    className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {detailModalView === 'upload_csv' ? (
                /* CSV UPLOAD INTERFACE */
                <div className="space-y-4 text-xs">
                  {importResults ? (
                    /* Import Completed Results View */
                    <div className="space-y-4">
                      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                        <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          <span>Import Processing Completed</span>
                        </div>
                        <p className="text-xs text-emerald-700">
                          The contact file has been processed by the campaign manager. Contact associations have been saved.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-center">
                          <div className="text-[10px] text-[#71717A] uppercase font-semibold">Total Rows</div>
                          <div className="text-lg font-bold text-[#121214] mt-0.5">{importResults.totalRows}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                          <div className="text-[10px] text-emerald-700 uppercase font-semibold">Imported</div>
                          <div className="text-lg font-bold text-emerald-700 mt-0.5">{importResults.importedCount}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-center">
                          <div className="text-[10px] text-blue-700 uppercase font-semibold">Reused</div>
                          <div className="text-lg font-bold text-blue-700 mt-0.5">{importResults.reusedCount}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-center">
                          <div className="text-[10px] text-amber-700 uppercase font-semibold">Duplicates</div>
                          <div className="text-lg font-bold text-amber-700 mt-0.5">{importResults.duplicateCount}</div>
                        </div>
                      </div>

                      {importResults.failedCount > 0 && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
                          <div className="font-semibold flex items-center gap-1.5 text-xs">
                            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                            <span>{importResults.failedCount} row(s) could not be imported</span>
                          </div>
                          {importResults.errors && importResults.errors.length > 0 && (
                            <ul className="list-disc list-inside text-[11px] text-rose-700 max-h-32 overflow-y-auto space-y-0.5 mt-1">
                              {importResults.errors.map((err, idx) => (
                                <li key={idx}>
                                  Row {err.row}: {err.error} {err.name ? `(${err.name})` : ''}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      <div className="pt-2 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={resetUploadState}
                          className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 font-semibold text-[#121214] transition-colors"
                        >
                          Import Another File
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailModalView('leads');
                            resetUploadState();
                          }}
                          className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold transition-colors"
                        >
                          View Campaign Leads
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* File Selection & Validation View */
                    <div className="space-y-4">
                      {/* Hidden File Input */}
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept=".csv,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xlsx,.xls"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFile(file);
                        }}
                        className="hidden"
                      />

                      {/* Dropzone */}
                      <div
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={`p-6 border-2 border-dashed rounded-2xl cursor-pointer text-center transition-all ${
                          isDragging
                            ? 'border-[#FF6A00] bg-[#FF6A00]/5 scale-[0.99]'
                            : selectedFile
                            ? 'border-[#E5E7EB] bg-[#F4F5F7]/40 hover:border-neutral-400'
                            : 'border-[#E5E7EB] bg-[#F4F5F7] hover:border-[#FF6A00]/50 hover:bg-[#FF6A00]/5'
                        }`}
                      >
                        <FileSpreadsheet className={`w-8 h-8 mx-auto mb-2 transition-colors ${
                          isDragging ? 'text-[#FF6A00]' : 'text-neutral-400'
                        }`} />
                        <div className="font-semibold text-xs text-[#121214]">
                          {selectedFile ? 'Click to replace or drag in another spreadsheet' : 'Click to browse or drag and drop your Excel or CSV file'}
                        </div>
                        <div className="text-[11px] text-[#71717A] mt-1">
                          Supports Excel (.xlsx, .xls) and CSV (.csv) files
                        </div>
                      </div>

                      {/* Required & Optional Columns Guideline Pill */}
                      <div className="p-3 rounded-xl bg-orange-50/60 border border-orange-200/80 text-xs space-y-1.5">
                        <div className="flex items-center gap-1.5 font-semibold text-[#121214]">
                          <FileSpreadsheet className="w-4 h-4 text-[#FF6A00]" />
                          <span>Spreadsheet Column Guidelines</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          <div className="p-2 rounded-lg bg-white border border-orange-100">
                            <span className="font-bold text-emerald-700">✓ Required:</span>
                            <span className="text-neutral-700 ml-1">Customer Name & Phone Number</span>
                            <p className="text-[10px] text-neutral-500 mt-0.5">Headers: Name, Full Name, Phone, Mobile</p>
                          </div>
                          <div className="p-2 rounded-lg bg-white border border-orange-100">
                            <span className="font-bold text-blue-700">ℹ Optional:</span>
                            <span className="text-neutral-700 ml-1">Email, Company, Location</span>
                            <p className="text-[10px] text-neutral-500 mt-0.5">Headers: Email, Company, City, Notes</p>
                          </div>
                        </div>
                      </div>

                      {/* Selected File Details */}
                      {selectedFile && (
                        <div className="flex items-center justify-between p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-orange-100 border border-orange-200 flex items-center justify-center shrink-0">
                              <FileSpreadsheet className="w-4 h-4 text-[#FF6A00]" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-xs text-[#121214] truncate">{selectedFile.name}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                  selectedFile.name.toLowerCase().endsWith('.xlsx') || selectedFile.name.toLowerCase().endsWith('.xls')
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-blue-100 text-blue-800 border border-blue-200'
                                }`}>
                                  {selectedFile.name.toLowerCase().endsWith('.xlsx') || selectedFile.name.toLowerCase().endsWith('.xls') ? 'Excel' : 'CSV'}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#71717A]">
                                {formatFileSize(selectedFile.size)} • {selectedFile.name.split('.').pop()?.toUpperCase()} format
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              resetUploadState();
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold text-neutral-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-200"
                          >
                            Remove
                          </button>
                        </div>
                      )}

                      {/* Error Alert */}
                      {uploadError && (
                        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <div className="text-xs">
                            <div className="font-semibold">Validation Error</div>
                            <div className="text-[11px] text-rose-700 mt-0.5">{uploadError}</div>
                          </div>
                        </div>
                      )}

                      {/* Validation & Preview */}
                      {validation && validation.valid && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <div className="font-semibold text-[#121214] flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Detected {validation.totalRows} contact row(s)</span>
                            </div>
                            <span className="text-[#71717A]">
                              Columns: {validation.nameColumn}, {validation.phoneColumn}
                            </span>
                          </div>

                          <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white">
                            <div className="p-2 bg-[#F4F5F7] border-b border-[#E5E7EB] text-[10px] uppercase font-bold text-[#71717A] tracking-wider">
                              Preview (First {validation.previewRows.length} rows)
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB] text-[10px] font-semibold text-[#71717A] uppercase">
                                  <tr>
                                    <th className="py-2 px-3">Name</th>
                                    <th className="py-2 px-3">Phone</th>
                                    {validation.previewRows.some((r) => r.email) && (
                                      <th className="py-2 px-3">Email</th>
                                    )}
                                    {validation.previewRows.some((r) => r.company) && (
                                      <th className="py-2 px-3">Company</th>
                                    )}
                                    {validation.previewRows.some((r) => r.location) && (
                                      <th className="py-2 px-3">Location</th>
                                    )}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#E5E7EB]">
                                  {validation.previewRows.map((row, idx) => (
                                    <tr key={idx} className="hover:bg-neutral-50">
                                      <td className="py-2 px-3 font-medium text-[#121214]">{row.name}</td>
                                      <td className="py-2 px-3 font-mono text-[11px] text-[#71717A]">{row.phone}</td>
                                      {validation.previewRows.some((r) => r.email) && (
                                        <td className="py-2 px-3 text-[#71717A]">{row.email || '—'}</td>
                                      )}
                                      {validation.previewRows.some((r) => r.company) && (
                                        <td className="py-2 px-3 text-[#71717A]">{row.company || '—'}</td>
                                      )}
                                      {validation.previewRows.some((r) => r.location) && (
                                        <td className="py-2 px-3 text-[#71717A]">{row.location || '—'}</td>
                                      )}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Modal Actions */}
                      <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#E5E7EB]">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailModalView('leads');
                            resetUploadState();
                          }}
                          className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 font-semibold text-[#121214] transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleImportContacts}
                          disabled={!validation?.valid || importingCsv}
                          className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-2 shadow-xs disabled:opacity-50 transition-colors"
                        >
                          {importingCsv ? (
                            <>
                              <RotateCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Importing {validation?.totalRows ?? ''} Contacts...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5" />
                              <span>Import {validation ? `${validation.totalRows} Contacts` : 'Contacts'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* LEADS LIST VIEW */
                <div>
                  {loadingLeads ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#71717A]">
                      <RotateCw className="w-5 h-5 animate-spin text-[#FF6A00]" />
                      <span>Loading campaign leads...</span>
                    </div>
                  ) : campaignLeads.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-[#E5E7EB] rounded-2xl bg-[#F4F5F7] text-xs space-y-3">
                      <FileSpreadsheet className="w-8 h-8 text-neutral-300 mx-auto" />
                      <div>
                        <div className="font-semibold text-sm text-[#121214]">No leads currently in this campaign</div>
                        <div className="text-[11px] text-[#71717A] mt-1">
                          Click &ldquo;Import Leads (Excel / CSV)&rdquo; to upload your contact list.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          resetUploadState();
                          setDetailModalView('upload_csv');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold transition-colors"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Import Leads (Excel / CSV)</span>
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-[#E5E7EB] rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F4F5F7] border-b border-[#E5E7EB] text-[#71717A] uppercase font-semibold text-[10px]">
                          <tr>
                            <th className="py-2.5 px-3">Lead Name</th>
                            <th className="py-2.5 px-3">Phone</th>
                            <th className="py-2.5 px-3">AI Temperature</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Attempts</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                          {campaignLeads.map((lead) => {
                            const temp = (lead.lead_temperature || lead.qualification_status || '').toUpperCase();
                            return (
                              <tr key={lead.id} className="hover:bg-[#F4F5F7]/50">
                                <td className="py-2.5 px-3 font-semibold text-[#121214]">{lead.full_name}</td>
                                <td className="py-2.5 px-3 font-mono text-[11px]">{lead.maskedPhone || lead.phone_e164}</td>
                                <td className="py-2.5 px-3">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    temp === 'HOT' || temp === 'HOT LEAD'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : temp === 'WARM' || temp === 'WARM LEAD'
                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                      : temp === 'COLD' || temp === 'COLD LEAD'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                  }`}>
                                    {temp === 'HOT' || temp === 'HOT LEAD'
                                      ? 'HOT LEAD'
                                      : temp === 'WARM' || temp === 'WARM LEAD'
                                      ? 'WARM LEAD'
                                      : temp === 'COLD' || temp === 'COLD LEAD'
                                      ? 'COLD LEAD'
                                      : 'UNCLASSIFIED'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-neutral-100 text-neutral-700">
                                    {lead.status}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3">{lead.call_attempts}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* SINGLE CUSTOMER CALL MODAL */}
      <SingleCustomerCallModal
        isOpen={singleCallModalOpen}
        onClose={() => setSingleCallModalOpen(false)}
        onSuccess={fetchCampaigns}
      />
    </div>
  );
}
