'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  Megaphone,
  Plus,
  Play,
  Pause,
  RotateCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  PhoneCall,
  FileSpreadsheet,
  Upload,
  TrendingUp,
  ListFilter,
  ExternalLink,
  ShieldCheck,
  Activity,
  Bot,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Download,
  FileJson,
  XCircle,
  LayoutGrid,
  Table as TableIcon,
  Search,
  Clock,
  Check,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FormField,
  Input,
  Modal,
  ModalFooter,
  PageHeader,
  Select,
  Tabs,
  CampaignCardSkeleton,
  TableSkeleton,
  useToast,
  useConfirm,
} from '@/components/ui';
import { SingleCustomerCallModal } from '@/components/calling/SingleCustomerCallModal';
import { describeCadence, getIstWindowState } from '@/components/calling/campaignCadence';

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
  config?: { pause_reason?: string } | null;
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

function CallingWindowNotice() {
  const [state, setState] = useState(() => getIstWindowState());
  useEffect(() => {
    const t = setInterval(() => setState(getIstWindowState()), 60_000);
    return () => clearInterval(t);
  }, []);
  return (
    <div
      role="status"
      className={`flex items-start gap-3 px-4 py-3 rounded-xl border text-sm ${
        state.open ? 'bg-[#FFFDF8] border-[#E6DFD1] text-[#17150F]' : 'bg-[#FDF6EA] border-[#EFD9B4] text-[#8A5200]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${state.open ? 'bg-[#00C853]' : 'bg-[#B26A00]'}`}
      />
      <p className="leading-relaxed">
        {state.open ? (
          <>
            <span className="font-medium">Calling window open.</span>{' '}
            <span className="text-[#6E6556]">
              It is {state.time} IST. Calls can be placed between 09:00 and 21:00 IST; each campaign also keeps to its own hours.
            </span>
          </>
        ) : (
          <>
            <span className="font-medium">Outside the calling window.</span> It is {state.time} IST. Calls can be placed
            between 09:00 and 21:00 IST, so running campaigns pause and resume at 09:00 IST
            {state.opensTomorrow ? ' tomorrow' : ''}.
          </>
        )}
      </p>
    </div>
  );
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

  const [activeTab, setActiveTab] = useState<'overview' | 'list' | 'queue' | 'results'>('list');
  const [listViewMode, setListViewMode] = useState<'cards' | 'table'>('cards');

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'RUNNING' | 'PAUSED' | 'DRAFT' | 'COMPLETED'>('ALL');
  const [reconcilingId, setReconcilingId] = useState<string | null>(null);

  // Multi-step Modal: Create Campaign
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createStep, setCreateStep] = useState<1 | 2 | 3>(1);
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

  // Step 3 optional contacts upload inside Create Campaign flow
  const createFileInputRef = useRef<HTMLInputElement | null>(null);
  const [createSelectedFile, setCreateSelectedFile] = useState<File | null>(null);
  const [createRawCsv, setCreateRawCsv] = useState('');
  const [createCsvValidation, setCreateCsvValidation] = useState<CsvValidationResult | null>(null);
  const [createCsvError, setCreateCsvError] = useState<string | null>(null);

  // Detail / CSV Upload Modal
  const [detailCampaignId, setDetailCampaignId] = useState<string | null>(null);
  const [detailCampaign, setDetailCampaign] = useState<Campaign | null>(null);
  const [campaignLeads, setCampaignLeads] = useState<LeadInCampaign[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [detailModalView, setDetailModalView] = useState<'leads' | 'upload_csv'>('leads');

  // CSV File Upload State (for existing campaign)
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
    setError(null);
    await Promise.all([fetchCampaigns(), fetchAgents()]);
    setLoading(false);
  };

  useEffect(() => {
    reloadAll();
  }, []);

  const resetCreateWizard = () => {
    setCreateStep(1);
    setCreateName('');
    setCreateScheduleType('IMMEDIATE');
    setCreateDailyStart('09:00');
    setCreateDailyEnd('19:00');
    setCreateConcurrency(5);
    setCreateMaxAttempts(2);
    setCreateRetryDelay(30);
    setCreateRetryUnanswered(true);
    setCreateRetryBusy(true);
    setCreateError(null);
    setCreateSelectedFile(null);
    setCreateRawCsv('');
    setCreateCsvValidation(null);
    setCreateCsvError(null);
    if (createFileInputRef.current) createFileInputRef.current.value = '';
  };

  const openCreateModal = () => {
    resetCreateWizard();
    if (agents.length === 0) {
      fetchAgents();
    } else if (!createAgentId && agents.length > 0) {
      setCreateAgentId(agents[0].id);
    }
    setCreateModalOpen(true);
  };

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

  const handleSpreadsheetRead = async (file: File) => {
    const fileName = file.name.toLowerCase();
    const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls');
    const isCsv =
      fileName.endsWith('.csv') ||
      file.type === 'text/csv' ||
      file.type === 'application/vnd.ms-excel' ||
      file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      file.type === 'text/plain';

    if (!isCsv && !isExcel) {
      throw new Error('Invalid file format. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.');
    }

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

    const res = parseAndValidateCsv(csvContent);
    return { csvContent, res };
  };

  const handleCreateFile = async (file: File) => {
    setCreateSelectedFile(file);
    setCreateCsvError(null);
    try {
      const { csvContent, res } = await handleSpreadsheetRead(file);
      setCreateRawCsv(csvContent);
      setCreateCsvValidation(res);
      if (!res.valid) {
        setCreateCsvError(res.error || 'Spreadsheet validation failed.');
      }
    } catch (err: any) {
      setCreateCsvValidation(null);
      setCreateRawCsv('');
      setCreateCsvError(err.message || 'Failed to read spreadsheet.');
    }
  };

  const handleCreateCampaign = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!createName.trim()) {
      setCreateError('Campaign name is required.');
      setCreateStep(1);
      toast.error('Campaign name is required.');
      return;
    }
    if (!createAgentId) {
      setCreateError('Please select an assigned AI Agent. If none exist, please create an agent first.');
      setCreateStep(1);
      toast.error('Choose an agent for this campaign.');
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

      const newCampaignId = data.campaign?.id;
      if (newCampaignId && createRawCsv.trim() && createCsvValidation?.valid) {
        const importRes = await fetch(`/api/campaigns/${newCampaignId}/leads`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            csvContent: createRawCsv,
            confirmConsent: true,
            consentSource: 'CAMPAIGN_CSV_IMPORT',
            source: 'CAMPAIGN_CSV_IMPORT',
          }),
        });
        const importData = await importRes.json().catch(() => ({}));
        if (importRes.ok) {
          toast.success(
            `Campaign created with ${importData.importedCount ?? createCsvValidation.totalRows} imported contacts.`
          );
        } else {
          toast.warning('Campaign created, but contact import failed: ' + (importData.error || 'Unknown error'));
        }
      } else {
        toast.success('Campaign created');
      }

      setCreateModalOpen(false);
      resetCreateWizard();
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
      // The server enforces the TRAI calling window (09:00 to 21:00 IST); it may refuse or pause with a reason.
      const res = await fetch(`/api/campaigns/${campaignId}/start`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to start campaign');
      if (data.success === false) {
        toast.error(
          data.action === 'RESTRICTED'
            ? `${data.message || 'Outside the permitted calling window.'} Calls can be placed between 09:00 and 21:00 IST.`
            : data.message || data.error || 'The campaign could not start'
        );
        await fetchCampaigns();
        return;
      }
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

  const handleCancelCampaign = async (campaignId: string) => {
    const ok = await confirm({
      title: 'Cancel this campaign?',
      message:
        'Contacts still in the queue will not be called. Completed calls and their records are kept. A cancelled campaign cannot be restarted.',
      confirmText: 'Cancel campaign',
      variant: 'warning',
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/campaigns/${campaignId}/cancel`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to cancel campaign');
      toast.success(data.message || 'Campaign cancelled');
      await fetchCampaigns();
      if (detailCampaign?.id === campaignId) {
        setDetailCampaign((prev) => (prev ? { ...prev, status: 'CANCELLED' } : null));
      }
    } catch (err: any) {
      toast.error(err.message || 'Error cancelling campaign');
    }
  };

  const handleReconcileCampaign = async (campaignId: string) => {
    try {
      setReconcilingId(campaignId);
      const res = await fetch(`/api/campaigns/${campaignId}/reconcile`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reconcile campaign');
      toast.success('Call statuses reconciled');
      await fetchCampaigns();
    } catch (err: any) {
      toast.error(err.message || 'Error reconciling campaign');
    } finally {
      setReconcilingId(null);
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    const ok = await confirm({
      title: 'Delete this campaign?',
      message:
        'The campaign is removed. Completed call records and leads are kept. This cannot be undone.',
      confirmText: 'Delete campaign',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete campaign');
      toast.success('Campaign deleted');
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
    setSelectedFile(file);
    setUploadError(null);
    setImportResults(null);

    try {
      const { csvContent, res } = await handleSpreadsheetRead(file);
      setRawCsvContent(csvContent);
      setValidation(res);
      if (!res.valid) {
        setUploadError(res.error || 'Spreadsheet validation failed.');
      }
    } catch (err: any) {
      setValidation(null);
      setRawCsvContent('');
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

      const leadsRes = await fetch(`/api/campaigns/${detailCampaign.id}/leads`);
      if (leadsRes.ok) {
        const leadsData = await leadsRes.json();
        setCampaignLeads(leadsData.leads || []);
      }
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
      (c.agent_name || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalCampaigns = campaigns.length;
  const runningCampaigns = campaigns.filter((c) => c.status === 'RUNNING').length;
  const totalLeadsAssigned = campaigns.reduce((acc, c) => acc + (c.total_assigned_leads || 0), 0);
  const totalCallsDone = campaigns.reduce((acc, c) => acc + (c.completed_assigned_leads || 0), 0);
  const totalVerifiedConnected = campaigns.reduce((acc, c) => acc + (c.verified_successful_calls || 0), 0);

  const renderStatusBadge = (status: Campaign['status']) => {
    switch (status) {
      case 'RUNNING':
        return <Badge variant="orange" dot>Running</Badge>;
      case 'PAUSED':
        return <Badge variant="warning" dot>Paused</Badge>;
      case 'COMPLETED':
        return <Badge variant="success" dot>Completed</Badge>;
      case 'CANCELLED':
        return <Badge variant="error" dot>Cancelled</Badge>;
      case 'SCHEDULED':
        return <Badge variant="info" dot>Scheduled</Badge>;
      case 'DRAFT':
        return <Badge variant="neutral" dot>Draft</Badge>;
      default:
        return <Badge variant="neutral" dot>{status ? String(status).charAt(0) + String(status).slice(1).toLowerCase() : 'Unknown'}</Badge>;
    }
  };

  const getCampaignProgress = (camp: Campaign) => {
    const total = camp.total_assigned_leads || camp.total_leads || 0;
    const completed = camp.completed_assigned_leads || camp.completed_leads || 0;
    const pct =
      typeof camp.completion_percentage === 'number' && !isNaN(camp.completion_percentage)
        ? Math.min(100, Math.max(0, Math.round(camp.completion_percentage)))
        : total > 0
        ? Math.min(100, Math.round((completed / total) * 100))
        : 0;
    return { total, completed, pct };
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Campaigns"
        subtitle="Call a list of contacts with one of your agents, on a schedule you control."
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={reloadAll}
              disabled={loading}
              leftIcon={<RotateCw className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />}
            >
              Refresh
            </Button>
            <Link
              href="/dashboard/campaigns/queue"
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] text-[#17150F] hover:bg-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
            >
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              Live queue
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSingleCallModalOpen(true)}
              leftIcon={<PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Call one contact
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateModal}
              leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Create campaign
            </Button>
          </>
        }
      />

      <CallingWindowNotice />

      {error && (
        <div role="alert" className="px-4 py-3 rounded-xl bg-[#FDF1F0] border border-[#F2C9C5] text-[#A61F1F] text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={reloadAll}>
            Try again
          </Button>
        </div>
      )}

      <Tabs
        value={activeTab}
        onChange={(id) => setActiveTab(id as any)}
        items={[
          { id: 'overview', label: 'Overview', icon: <TrendingUp className="w-3.5 h-3.5" /> },
          { id: 'list', label: 'Campaigns', count: campaigns.length, icon: <ListFilter className="w-3.5 h-3.5" /> },
          { id: 'queue', label: 'Calling rules', icon: <Activity className="w-3.5 h-3.5" /> },
          { id: 'results', label: 'Outcomes', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
        ]}
      />

      {/* TAB 1: CAMPAIGN OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Campaigns', value: totalCampaigns, note: 'Across all statuses' },
              { label: 'Running', value: runningCampaigns, note: 'Dialling now or waiting for the window' },
              { label: 'Contacts assigned', value: totalLeadsAssigned, note: 'Imported for calling' },
              { label: 'Connected calls', value: totalVerifiedConnected, note: `${totalCallsDone} contacts processed` },
            ].map((m) => (
              <Card key={m.label} padding="md">
                <span className="text-xs text-[#6E6556]">{m.label}</span>
                <div className="mt-1 font-display text-3xl text-[#17150F] tabular-nums">{m.value}</div>
                <div className="text-xs text-[#6E6556] mt-1">{m.note}</div>
              </Card>
            ))}
          </div>

          <Card padding="lg" className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="font-display text-lg text-[#17150F]">Start a new campaign</h2>
              <p className="text-sm text-[#6E6556] max-w-xl leading-relaxed">
                Pick an agent, set the hours and retry rules, and import a CSV or Excel list. You can import contacts later too.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={openCreateModal} leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}>
              Create campaign
            </Button>
          </Card>
        </div>
      )}

      {/* TAB 2: CAMPAIGN LIST */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
              <div className="w-full sm:max-w-xs">
                <Input
                  type="search"
                  aria-label="Search campaigns"
                  placeholder="Search campaigns or agents"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  leftIcon={<Search className="w-3.5 h-3.5" />}
                />
              </div>

              <div role="group" aria-label="Filter by status" className="flex items-center gap-0.5 bg-[#F1ECE1] p-0.5 rounded-[10px] border border-[#E6DFD1] text-xs font-medium overflow-x-auto">
                {(['ALL', 'RUNNING', 'PAUSED', 'DRAFT', 'COMPLETED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={statusFilter === st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                      statusFilter === st
                        ? 'bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1] shadow-[0_1px_2px_rgba(23,21,15,0.06)]'
                        : 'text-[#6E6556] hover:text-[#17150F] border border-transparent'
                    }`}
                  >
                    {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1 bg-[#F5F1E8] p-1 rounded-xl border border-[#E6DFD1] self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setListViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  listViewMode === 'cards' ? 'bg-[#FFFDF8] text-[#17150F] shadow-xs' : 'text-[#6E6556] hover:text-[#17150F]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setListViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  listViewMode === 'table' ? 'bg-[#FFFDF8] text-[#17150F] shadow-xs' : 'text-[#6E6556] hover:text-[#17150F]'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                Table
              </button>
            </div>
          </div>

          {loading ? (
            listViewMode === 'cards' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <CampaignCardSkeleton />
                <CampaignCardSkeleton />
                <CampaignCardSkeleton />
              </div>
            ) : (
              <TableSkeleton rows={5} cols={6} />
            )
          ) : filteredCampaigns.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="w-5 h-5" />}
              title={campaigns.length === 0 ? 'Create your first campaign' : 'No campaigns match'}
              description={
                campaigns.length === 0
                  ? 'A campaign calls a list of contacts with one of your agents, inside the hours you set.'
                  : 'Try another search or status filter.'
              }
              action={
                campaigns.length === 0 ? (
                  <Button variant="primary" size="sm" onClick={openCreateModal} leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}>
                    Create campaign
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => { setSearchQuery(''); setStatusFilter('ALL'); }}>
                    Clear filters
                  </Button>
                )
              }
            />
          ) : listViewMode === 'cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCampaigns.map((camp) => {
                const { total, completed, pct } = getCampaignProgress(camp);
                const verified = camp.verified_successful_calls ?? 0;

                return (
                  <Card key={camp.id} padding="md" hoverable className="flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-display text-lg leading-snug text-[#17150F] truncate">
                            <Link
                              href={`/dashboard/campaigns/${camp.id}`}
                              className="hover:text-[#E65C00] transition-colors focus-visible:outline-none focus-visible:underline"
                            >
                              {camp.name}
                            </Link>
                          </h2>
                          <div className="text-xs text-[#6E6556] flex items-center gap-1.5 mt-0.5">
                            <Bot className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{camp.agent_name || 'No agent'}</span>
                          </div>
                        </div>
                        {renderStatusBadge(camp.status)}
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#6E6556] tabular-nums">
                            {completed} of {total} contacts called
                          </span>
                          <span className="font-medium text-[#17150F] tabular-nums">{pct}%</span>
                        </div>
                        <div
                          className="w-full h-1.5 rounded-full bg-[#EDE6D8] overflow-hidden"
                          role="progressbar"
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${camp.name} progress`}
                        >
                          <div
                            className="h-full rounded-full bg-[#E65C00] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {/* Metrics Row */}
                      <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-[#E6DFD1] text-sm">
                        <div>
                          <dt className="text-xs text-[#6E6556]">Contacts</dt>
                          <dd className="text-[#17150F] tabular-nums">{total}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-[#6E6556]">Connected</dt>
                          <dd className="text-[#17150F] tabular-nums">{verified}</dd>
                        </div>
                      </dl>
                      <p className="text-xs text-[#6E6556] leading-relaxed">
                        {describeCadence({
                          maxAttempts: camp.max_attempts_per_lead ?? camp.retry_limit,
                          retryDelayMinutes: camp.retry_delay_minutes,
                          start: camp.daily_start_time,
                          end: camp.daily_end_time,
                          retryOnUnanswered: camp.retry_on_unanswered,
                          retryOnBusy: camp.retry_on_busy,
                          days: camp.calling_days,
                        })}
                        .
                      </p>
                      {camp.status === 'PAUSED' && camp.config?.pause_reason && (
                        <p className="text-xs text-[#8A5200] leading-relaxed">Paused: {camp.config.pause_reason}</p>
                      )}
                    </div>

                    {/* Aligned Action Controls without overflow */}
                    <div className="pt-3 border-t border-[#E6DFD1] flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1 flex-wrap">
                        {camp.status === 'RUNNING' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePauseCampaign(camp.id)}
                            leftIcon={<Pause className="w-3 h-3" aria-hidden="true" />}
                          >
                            Pause
                          </Button>
                        ) : camp.status !== 'COMPLETED' && camp.status !== 'CANCELLED' ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleStartCampaign(camp.id)}
                            leftIcon={<Play className="w-3 h-3" aria-hidden="true" />}
                          >
                            {camp.status === 'PAUSED' ? 'Resume' : 'Start'}
                          </Button>
                        ) : null}

                        {camp.status !== 'COMPLETED' && camp.status !== 'CANCELLED' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCancelCampaign(camp.id)}
                            aria-label={`Cancel ${camp.name}`}
                            title="Cancel campaign"
                            className="px-2"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        )}

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleReconcileCampaign(camp.id)}
                          loading={reconcilingId === camp.id}
                          aria-label={`Reconcile call statuses for ${camp.name}`}
                          title="Reconcile queue and call statuses"
                          className="px-2"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openCampaignDetails(camp)}
                          leftIcon={<FileSpreadsheet className="w-3 h-3" aria-hidden="true" />}
                        >
                          Contacts
                        </Button>
                      </div>

                      <div className="flex items-center gap-1">
                        <a
                          href={`/api/campaigns/${camp.id}/leads/export/xlsx`}
                          className="h-8 px-2 inline-flex items-center gap-1 rounded-[10px] text-xs font-medium text-[#6E6556] hover:text-[#17150F] hover:bg-[#EDE6D8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                          title="Export contacts as Excel"
                        >
                          <Download className="w-3 h-3" aria-hidden="true" />
                          Excel
                        </a>
                        <a
                          href={`/api/campaigns/${camp.id}/leads/export/json`}
                          className="h-8 px-2 inline-flex items-center gap-1 rounded-[10px] text-xs font-medium text-[#6E6556] hover:text-[#17150F] hover:bg-[#EDE6D8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                          title="Export contacts as JSON"
                        >
                          <FileJson className="w-3 h-3" aria-hidden="true" />
                          JSON
                        </a>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteCampaign(camp.id)}
                          aria-label={`Delete ${camp.name}`}
                          title="Delete campaign"
                          className="px-2 hover:text-[#C62828]"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#FFFDF8] rounded-2xl border border-[#E6DFD1] overflow-hidden shadow-[0_1px_2px_rgba(23,21,15,0.04)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F0] border-b border-[#E6DFD1] text-[#6E6556] font-medium text-xs">
                    <tr>
                      <th scope="col" className="py-3 px-4 font-medium">Campaign</th>
                      <th scope="col" className="py-3 px-4 font-medium">Agent</th>
                      <th scope="col" className="py-3 px-4 font-medium">Progress</th>
                      <th scope="col" className="py-3 px-4 font-medium">Connected</th>
                      <th scope="col" className="py-3 px-4 font-medium">Status</th>
                      <th scope="col" className="py-3 px-4 text-right font-medium"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DFD1]">
                    {filteredCampaigns.map((camp) => {
                      const { total, completed, pct } = getCampaignProgress(camp);
                      return (
                        <tr key={camp.id} className="hover:bg-[#FAF7F0] transition-colors">
                          <td className="py-3.5 px-4 font-semibold text-[#17150F]">
                            <Link
                              href={`/dashboard/campaigns/${camp.id}`}
                              className="hover:text-[#E65C00] transition-colors inline-flex items-center gap-1.5"
                            >
                              <span>{camp.name}</span>
                            </Link>
                          </td>
                          <td className="py-3.5 px-4 text-[#17150F]">{camp.agent_name}</td>
                          <td className="py-3.5 px-4 min-w-[160px]">
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="text-[#6E6556]">
                                {completed} / {total}
                              </span>
                              <span className="font-mono font-semibold text-[#17150F]">{pct}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[#F5F1E8] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#E65C00]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-semibold text-[#138A4B]">
                            {camp.verified_successful_calls ?? 0}
                          </td>
                          <td className="py-3.5 px-4">{renderStatusBadge(camp.status)}</td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {camp.status === 'RUNNING' ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handlePauseCampaign(camp.id)}
                                  title="Pause campaign"
                                  aria-label={`Pause ${camp.name}`}
                                  className="px-2"
                                >
                                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                                </Button>
                              ) : camp.status !== 'COMPLETED' && camp.status !== 'CANCELLED' ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleStartCampaign(camp.id)}
                                  title="Start or resume campaign"
                                  aria-label={`Start ${camp.name}`}
                                  className="px-2"
                                >
                                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                                </Button>
                              ) : null}
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleReconcileCampaign(camp.id)}
                                loading={reconcilingId === camp.id}
                                title="Reconcile call statuses"
                                aria-label={`Reconcile ${camp.name}`}
                                className="px-2"
                              >
                                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openCampaignDetails(camp)}
                              >
                                Contacts
                              </Button>
                              <a
                                href={`/api/campaigns/${camp.id}/leads/export/xlsx`}
                                className="h-7 px-2 inline-flex items-center rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] hover:bg-[#F5F1E8] text-[11px] font-medium text-[#17150F]"
                                title="Export contacts as Excel"
                              >
                                Excel
                              </a>
                              <a
                                href={`/api/campaigns/${camp.id}/leads/export/json`}
                                className="h-7 px-2 inline-flex items-center rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] hover:bg-[#F5F1E8] text-[11px] font-medium text-[#17150F]"
                                title="Export JSON"
                              >
                                JSON
                              </a>
                              <Link href={`/dashboard/campaigns/${camp.id}`}>
                                <Button variant="secondary" size="sm" className="h-7 px-2.5 text-[11px]">
                                  Details
                                </Button>
                              </Link>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteCampaign(camp.id)}
                                title="Delete campaign"
                                aria-label={`Delete ${camp.name}`}
                                className="px-2 hover:text-[#C62828]"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CALLING RULES */}
      {activeTab === 'queue' && (
        <div className="space-y-5">
          <Card padding="lg" className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg text-[#17150F]">How campaigns dial</h2>
                <p className="text-sm text-[#6E6556] mt-1 max-w-2xl leading-relaxed">
                  Calls are placed only between 09:00 and 21:00 IST (TRAI), and only inside each campaign&apos;s own hours.
                  Outside that window running campaigns pause and resume in the next window. Numbers on your suppression
                  list are never dialled, and each number is dialled once per attempt.
                </p>
              </div>
              <Link
                href="/dashboard/campaigns/queue"
                className="shrink-0 inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] text-[#17150F] hover:bg-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
              >
                Open live queue
              </Link>
            </div>
          </Card>

          {campaigns.length === 0 ? (
            <EmptyState
              compact
              title="No campaign rules yet"
              description="Each campaign's hours, concurrency and retry rules appear here once you create one."
            />
          ) : (
            <Card>
              <ul className="divide-y divide-[#E6DFD1]">
                {campaigns.map((camp) => (
                  <li key={camp.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/campaigns/${camp.id}`}
                        className="text-sm font-medium text-[#17150F] hover:text-[#E65C00]"
                      >
                        {camp.name}
                      </Link>
                      <p className="text-xs text-[#6E6556] mt-0.5 leading-relaxed">
                        {describeCadence({
                          maxAttempts: camp.max_attempts_per_lead ?? camp.retry_limit,
                          retryDelayMinutes: camp.retry_delay_minutes,
                          start: camp.daily_start_time,
                          end: camp.daily_end_time,
                          retryOnUnanswered: camp.retry_on_unanswered,
                          retryOnBusy: camp.retry_on_busy,
                          days: camp.calling_days,
                        })}
                        . Up to {camp.concurrency_limit || 1} call{(camp.concurrency_limit || 1) === 1 ? '' : 's'} at a time.
                      </p>
                    </div>
                    {renderStatusBadge(camp.status)}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {/* TAB 4: CAMPAIGN RESULTS */}
      {activeTab === 'results' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Contacts processed', value: String(totalCallsDone) },
            {
              label: 'Processed share',
              value: totalLeadsAssigned > 0 ? `${((totalCallsDone / totalLeadsAssigned) * 100).toFixed(1)}%` : '0%',
              note: `of ${totalLeadsAssigned} assigned contacts`,
            },
            { label: 'Completed campaigns', value: String(campaigns.filter((c) => c.status === 'COMPLETED').length) },
          ].map((m) => (
            <Card key={m.label} padding="md">
              <span className="text-xs text-[#6E6556]">{m.label}</span>
              <div className="mt-1 font-display text-3xl text-[#17150F] tabular-nums">{m.value}</div>
              {m.note && <div className="text-xs text-[#6E6556] mt-1">{m.note}</div>}
            </Card>
          ))}
        </div>
      )}

      {/* MULTI-STEP MODAL: CREATE CAMPAIGN */}
      <Modal
        open={createModalOpen}
        onClose={() => {
          if (!creating) setCreateModalOpen(false);
        }}
        closeOnBackdropClick={!creating}
        closeOnEscape={!creating}
        size="lg"
        title="Create a campaign"
        description="Choose an agent, set when and how often to call, then add contacts now or later."
        contentClassName="space-y-5"
      >
        {/* Stepper Indicator */}
        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[10px] bg-[#F1ECE1] border border-[#E6DFD1] text-xs" aria-label="Steps">
          {[
            { step: 1 as const, label: 'Basics' },
            { step: 2 as const, label: 'Schedule and retries' },
            { step: 3 as const, label: 'Contacts' },
          ].map((s) => {
            const active = createStep === s.step;
            const done = createStep > s.step;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => {
                  if (s.step === 1 || (createName.trim() && createAgentId)) {
                    setCreateStep(s.step);
                  }
                }}
                aria-current={active ? 'step' : undefined}
                className={`px-3 py-2 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                  active
                    ? 'bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1] shadow-[0_1px_2px_rgba(23,21,15,0.06)]'
                    : done
                    ? 'text-[#138A4B] border border-transparent'
                    : 'text-[#6E6556] border border-transparent'
                }`}
              >
                {done && <Check className="w-3.5 h-3.5" />}
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>

        {createError && (
          <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
            <span>{createError}</span>
          </div>
        )}

        {createStep === 1 && (
          <div className="space-y-4">
            <FormField label="Campaign name" required>
              <Input
                type="text"
                required
                value={createName}
                onChange={(e) => {
                  setCreateName(e.target.value);
                  if (createError) setCreateError(null);
                }}
                placeholder="e.g. November site-visit follow-ups"
              />
            </FormField>

            <FormField
              label="Agent"
              required
              hint="The agent that speaks on every call in this campaign."
            >
              {agents.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[#FDF6EA] border border-[#EFD9B4] text-[#8A5200] text-sm space-y-2">
                  <p className="font-medium">You don&apos;t have an agent yet.</p>
                  <p className="text-xs">Campaigns need an agent to speak on each call. Create one, then come back.</p>
                  <Link
                    href="/dashboard/agents/create"
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-[10px] bg-[#0C0D11] text-[#FFFDF8] hover:bg-[#26231E]"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Create agent
                  </Link>
                </div>
              ) : (
                <Select
                  value={createAgentId}
                  onChange={(e) => {
                    setCreateAgentId(e.target.value);
                    if (createError) setCreateError(null);
                  }}
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
          </div>
        )}

        {createStep === 2 && (
          <div className="space-y-5 text-sm">
            <FormField label="When to start">
              <div className="grid grid-cols-2 gap-2.5">
                {(['IMMEDIATE', 'SCHEDULED'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setCreateScheduleType(mode)}
                    aria-pressed={createScheduleType === mode}
                    className={`p-3 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                      createScheduleType === mode
                        ? 'border-[#17150F] bg-[#FFFDF8] ring-1 ring-[#17150F]'
                        : 'border-[#E6DFD1] bg-[#FAF7F0] hover:bg-[#FFFDF8]'
                    }`}
                  >
                    <div className="font-medium text-sm text-[#17150F]">{mode === 'IMMEDIATE' ? 'When I start it' : 'On a schedule'}</div>
                    <div className="text-xs text-[#6E6556] mt-0.5">
                      {mode === 'IMMEDIATE'
                        ? 'Dials as soon as you press Start, inside calling hours'
                        : 'Dials only within the hours below'}
                    </div>
                  </button>
                ))}
              </div>
            </FormField>

            <div className="space-y-3">
              <div className="font-medium text-[#17150F] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#6E6556]" aria-hidden="true" />
                <span>Calling hours (IST)</span>
              </div>
              <p className="text-xs text-[#6E6556] -mt-1">Must fall within 09:00 to 21:00 IST; the server refuses calls outside it.</p>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="From">
                  <Input
                    type="time"
                    value={createDailyStart}
                    onChange={(e) => setCreateDailyStart(e.target.value)}
                  />
                </FormField>
                <FormField label="Until">
                  <Input
                    type="time"
                    value={createDailyEnd}
                    onChange={(e) => setCreateDailyEnd(e.target.value)}
                  />
                </FormField>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#E6DFD1]">
              <div className="font-medium text-[#17150F]">Concurrency and retries</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Calls at a time">
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    value={createConcurrency}
                    onChange={(e) => setCreateConcurrency(parseInt(e.target.value, 10) || 1)}
                  />
                </FormField>
                <FormField label="Attempts per contact">
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={createMaxAttempts}
                    onChange={(e) => setCreateMaxAttempts(parseInt(e.target.value, 10) || 1)}
                  />
                </FormField>
                <FormField label="Minutes between attempts">
                  <Input
                    type="number"
                    min={5}
                    max={1440}
                    value={createRetryDelay}
                    onChange={(e) => setCreateRetryDelay(parseInt(e.target.value, 10) || 30)}
                  />
                </FormField>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-[#17150F]">
                  <input
                    type="checkbox"
                    checked={createRetryUnanswered}
                    onChange={(e) => setCreateRetryUnanswered(e.target.checked)}
                    className="rounded border-[#D6CCB9] text-[#E65C00] focus:ring-[#E65C00]"
                  />
                  Retry when there&apos;s no answer
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-[#17150F]">
                  <input
                    type="checkbox"
                    checked={createRetryBusy}
                    onChange={(e) => setCreateRetryBusy(e.target.checked)}
                    className="rounded border-[#D6CCB9] text-[#E65C00] focus:ring-[#E65C00]"
                  />
                  Retry when the line is busy
                </label>
              </div>
              <p className="text-sm text-[#17150F] bg-[#FAF7F0] border border-[#E6DFD1] rounded-xl px-3.5 py-2.5" aria-live="polite">
                {describeCadence({
                  maxAttempts: createMaxAttempts,
                  retryDelayMinutes: createRetryDelay,
                  start: createDailyStart,
                  end: createDailyEnd,
                  retryOnUnanswered: createRetryUnanswered,
                  retryOnBusy: createRetryBusy,
                })}
                . Up to {createConcurrency} call{createConcurrency === 1 ? '' : 's'} at a time.
              </p>
            </div>
          </div>
        )}

        {createStep === 3 && (
          <div className="space-y-4 text-xs">
            <input
              type="file"
              ref={createFileInputRef}
              accept=".csv,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xlsx,.xls"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleCreateFile(file);
              }}
              className="hidden"
            />

            <div
              onClick={() => createFileInputRef.current?.click()}
              className="p-6 border-2 border-dashed border-[#E6DFD1] hover:border-[#E65C00] bg-[#FAF7F0] hover:bg-[#FFF4E8]/50 rounded-2xl text-center cursor-pointer transition-all"
            >
              <FileSpreadsheet className="w-8 h-8 text-[#E65C00] mx-auto mb-2" />
              <div className="font-semibold text-[#17150F]">
                {createSelectedFile
                  ? `${createSelectedFile.name} (${formatFileSize(createSelectedFile.size)})`
                  : 'Choose an Excel (.xlsx, .xls) or CSV file'}
              </div>
              <p className="text-[11px] text-[#6E6556] mt-1">
                Optional. Needs a name column and a phone column. You can import contacts later.
              </p>
            </div>

            {createCsvError && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]">
                {createCsvError}
              </div>
            )}

            {createCsvValidation && createCsvValidation.valid && (
              <div className="border border-[#E6DFD1] rounded-xl overflow-hidden bg-[#FFFDF8]">
                <div className="px-3 py-2 bg-[#FAF7F0] border-b border-[#E6DFD1] flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#17150F] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#138A4B]" />
                    Detected {createCsvValidation.totalRows} contact row(s)
                  </span>
                  <span className="text-[#6E6556]">
                    Preview ({createCsvValidation.previewRows.length} rows)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF7F0] border-b border-[#E6DFD1] text-xs font-medium text-[#6E6556]">
                      <tr>
                        <th className="py-2 px-3 font-medium">Name</th>
                        <th className="py-2 px-3">Phone</th>
                        <th className="py-2 px-3">Company</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DFD1]">
                      {createCsvValidation.previewRows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium text-[#17150F]">{row.name}</td>
                          <td className="py-2 px-3 font-mono text-[#6E6556]">{row.phone}</td>
                          <td className="py-2 px-3 text-[#6E6556]">{row.company || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        <ModalFooter className="-mx-5 -mb-5 mt-5 justify-between">
          <div>
            {createStep > 1 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCreateStep((s) => (s === 3 ? 2 : 1))}
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              >
                Back
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setCreateModalOpen(false)}>
                Cancel
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {createStep < 3 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (createStep === 1) {
                    if (!createName.trim()) {
                      setCreateError('Campaign name is required.');
                      return;
                    }
                    if (!createAgentId) {
                      setCreateError('Choose the agent for this campaign.');
                      return;
                    }
                    setCreateError(null);
                    setCreateStep(2);
                  } else {
                    setCreateStep(3);
                  }
                }}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleCreateCampaign()}
                loading={creating}
                disabled={agents.length === 0}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                {createCsvValidation?.valid
                  ? `Create and import ${createCsvValidation.totalRows} contacts`
                  : 'Create campaign'}
              </Button>
            )}
          </div>
        </ModalFooter>
      </Modal>

      {/* CAMPAIGN LEADS & CSV UPLOAD MODAL */}
      <Modal
        open={Boolean(detailCampaign)}
        onClose={() => {
          if (!importingCsv) {
            setDetailCampaign(null);
            resetUploadState();
          }
        }}
        size="lg"
        title={
          detailModalView === 'upload_csv' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDetailModalView('leads');
                  resetUploadState();
                }}
                className="p-1 rounded-lg hover:bg-[#F5F1E8] text-[#6E6556] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                aria-label="Back to contacts"
                title="Back to contacts"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span>Import contacts</span>
            </div>
          ) : (
            detailCampaign?.name || 'Campaign contacts'
          )
        }
        description={
          detailCampaign
            ? `${detailCampaign.agent_name || 'No agent'}, ${campaignLeads.length} contacts assigned`
            : undefined
        }
        contentClassName="space-y-4 text-xs"
      >
        {detailCampaign && detailModalView === 'upload_csv' ? (
          importResults ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#EEF7EF] border border-[#C7E8D0] text-[#0F7240] space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <ShieldCheck className="w-4 h-4 text-[#138A4B]" />
                  <span>Import finished</span>
                </div>
                <p className="text-xs">
                  The contact file has been processed and associations saved.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-[#FAF7F0] border border-[#E6DFD1] text-center">
                  <div className="text-[11px] text-[#6E6556] font-semibold">Rows</div>
                  <div className="text-lg font-bold text-[#17150F] mt-0.5">{importResults.totalRows}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#EEF7EF] border border-[#C7E8D0] text-center">
                  <div className="text-[11px] text-[#0F7240] font-semibold">Imported</div>
                  <div className="text-lg font-bold text-[#138A4B] mt-0.5">{importResults.importedCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-center">
                  <div className="text-[11px] text-[#1D4ED8] font-semibold">Reused</div>
                  <div className="text-lg font-bold text-[#2563EB] mt-0.5">{importResults.reusedCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-center">
                  <div className="text-[11px] text-[#B45309] font-semibold">Duplicates</div>
                  <div className="text-lg font-bold text-[#D97706] mt-0.5">{importResults.duplicateCount}</div>
                </div>
              </div>

              {importResults.failedCount > 0 && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] space-y-1">
                  <div className="font-semibold flex items-center gap-1.5 text-xs">
                    <AlertCircle className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>{importResults.failedCount} row(s) could not be imported</span>
                  </div>
                  {importResults.errors?.length > 0 && (
                    <ul className="list-disc list-inside text-[11px] max-h-32 overflow-y-auto space-y-0.5 mt-1">
                      {importResults.errors.map((err, idx) => (
                        <li key={idx}>
                          Row {err.row}: {err.error} {err.name ? `(${err.name})` : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <ModalFooter className="-mx-5 -mb-5 mt-4">
                <Button variant="outline" size="sm" onClick={resetUploadState}>
                  Import Another File
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setDetailModalView('leads');
                    resetUploadState();
                  }}
                >
                  View Campaign Leads
                </Button>
              </ModalFooter>
            </div>
          ) : (
            <div className="space-y-4">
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

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`p-6 border-2 border-dashed rounded-2xl cursor-pointer text-center transition-all ${
                  isDragging
                    ? 'border-[#E65C00] bg-[#FFF4E8]'
                    : 'border-[#E6DFD1] bg-[#FAF7F0] hover:border-[#E65C00]'
                }`}
              >
                <FileSpreadsheet
                  className={`w-8 h-8 mx-auto mb-2 ${
                    isDragging ? 'text-[#E65C00]' : 'text-[#6E6556]'
                  }`}
                />
                <div className="font-semibold text-xs text-[#17150F]">
                  {selectedFile
                    ? 'Click to replace or drag in another spreadsheet'
                    : 'Click to browse or drag and drop your Excel or CSV file'}
                </div>
                <div className="text-[11px] text-[#6E6556] mt-1">
                  Supports Excel (.xlsx, .xls) and CSV (.csv) files
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FFF4E8] border border-[#FCD9B6] text-xs space-y-1.5">
                <div className="font-semibold text-[#17150F]">What the file needs</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-[#FFFDF8] border border-[#FCD9B6]">
                    <span className="font-semibold text-[#0F7240]">Required:</span>{' '}
                    Customer Name &amp; Phone Number
                    <p className="text-[11px] text-[#6E6556] mt-0.5">
                      Headers: Name, Full Name, Phone, Mobile
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-[#FFFDF8] border border-[#FCD9B6]">
                    <span className="font-semibold text-[#1D4ED8]">Optional:</span>{' '}
                    Email, Company, Location
                    <p className="text-[11px] text-[#6E6556] mt-0.5">
                      Headers: Email, Company, City, Notes
                    </p>
                  </div>
                </div>
              </div>

              {selectedFile && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAF7F0] border border-[#E6DFD1]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#FFF4E8] border border-[#FCD9B6] flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-4 h-4 text-[#E65C00]" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-[#17150F] truncate">
                          {selectedFile.name}
                        </span>
                        <Badge variant={selectedFile.name.toLowerCase().includes('.xls') ? 'success' : 'info'}>
                          {selectedFile.name.toLowerCase().includes('.xls') ? 'Excel' : 'CSV'}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-[#6E6556]">
                        {formatFileSize(selectedFile.size)}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      resetUploadState();
                    }}
                  >
                    Remove
                  </Button>
                </div>
              )}

              {uploadError && (
                <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-semibold">We couldn't read this file</div>
                    <div className="text-[11px] mt-0.5">{uploadError}</div>
                  </div>
                </div>
              )}

              {validation && validation.valid && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="font-semibold text-[#17150F] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#138A4B]" />
                      <span>Detected {validation.totalRows} contact row(s)</span>
                    </div>
                    <span className="text-[#6E6556]">
                      Columns: {validation.nameColumn}, {validation.phoneColumn}
                    </span>
                  </div>

                  <div className="border border-[#E6DFD1] rounded-xl overflow-hidden bg-[#FFFDF8]">
                    <div className="p-2 bg-[#FAF7F0] border-b border-[#E6DFD1] text-[11px] font-semibold text-[#6E6556]">
                      Preview (First {validation.previewRows.length} rows)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF7F0] border-b border-[#E6DFD1] text-[11px] font-semibold text-[#6E6556]">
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
                        <tbody className="divide-y divide-[#E6DFD1]">
                          {validation.previewRows.map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-2 px-3 font-medium text-[#17150F]">{row.name}</td>
                              <td className="py-2 px-3 font-mono text-[11px] text-[#6E6556]">{row.phone}</td>
                              {validation.previewRows.some((r) => r.email) && (
                                <td className="py-2 px-3 text-[#6E6556]">{row.email || '—'}</td>
                              )}
                              {validation.previewRows.some((r) => r.company) && (
                                <td className="py-2 px-3 text-[#6E6556]">{row.company || '—'}</td>
                              )}
                              {validation.previewRows.some((r) => r.location) && (
                                <td className="py-2 px-3 text-[#6E6556]">{row.location || '—'}</td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              <ModalFooter className="-mx-5 -mb-5 mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDetailModalView('leads');
                    resetUploadState();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleImportContacts}
                  loading={importingCsv}
                  disabled={!validation?.valid}
                  leftIcon={<Upload className="w-3.5 h-3.5" />}
                >
                  {importingCsv
                    ? `Importing ${validation?.totalRows ?? ''}...`
                    : `Import ${validation ? `${validation.totalRows} Contacts` : 'Contacts'}`}
                </Button>
              </ModalFooter>
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  resetUploadState();
                  setDetailModalView('upload_csv');
                }}
                leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
              >
                Import Leads (Excel / CSV)
              </Button>
            </div>

            {loadingLeads ? (
              <TableSkeleton rows={4} cols={5} />
            ) : campaignLeads.length === 0 ? (
              <EmptyState
                compact
                icon={<FileSpreadsheet className="w-5 h-5" />}
                title="No contacts in this campaign yet"
                description="Import an Excel or CSV contact list to populate this campaign."
              />
            ) : (
              <div className="overflow-x-auto border border-[#E6DFD1] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F0] border-b border-[#E6DFD1] text-[#6E6556] font-semibold text-[11px]">
                    <tr>
                      <th className="py-2.5 px-3">Name</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Lead temperature</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Attempts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DFD1]">
                    {campaignLeads.map((lead) => {
                      const temp = (lead.lead_temperature || lead.qualification_status || '').toUpperCase();
                      return (
                        <tr key={lead.id} className="hover:bg-[#FAF7F0]">
                          <td className="py-2.5 px-3 font-semibold text-[#17150F]">
                            {lead.full_name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-[#6E6556]">
                            {lead.maskedPhone || lead.phone_e164}
                          </td>
                          <td className="py-2.5 px-3">
                            {temp === 'HOT' || temp === 'HOT LEAD' ? (
                              <Badge variant="orange">HOT LEAD</Badge>
                            ) : temp === 'WARM' || temp === 'WARM LEAD' ? (
                              <Badge variant="warning">WARM LEAD</Badge>
                            ) : temp === 'COLD' || temp === 'COLD LEAD' ? (
                              <Badge variant="info">COLD LEAD</Badge>
                            ) : (
                              <Badge variant="neutral">UNCLASSIFIED</Badge>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <Badge variant="neutral">{lead.status}</Badge>
                          </td>
                          <td className="py-2.5 px-3 font-mono">{lead.call_attempts}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>

      <SingleCustomerCallModal
        isOpen={singleCallModalOpen}
        onClose={() => setSingleCallModalOpen(false)}
        onSuccess={fetchCampaigns}
      />
    </div>
  );
}
