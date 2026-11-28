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
        toast.success('Campaign created successfully.');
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

  const handleCancelCampaign = async (campaignId: string) => {
    const ok = await confirm({
      title: 'Cancel Campaign',
      message:
        'Cancel this campaign? Pending queued contacts will not be dialed, while completed call records remain intact.',
      confirmText: 'Cancel Campaign',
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
      toast.success('Campaign queue & call statuses reconciled');
      await fetchCampaigns();
    } catch (err: any) {
      toast.error(err.message || 'Error reconciling campaign');
    } finally {
      setReconcilingId(null);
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
        return <Badge variant="orange" dot>{status}</Badge>;
      case 'PAUSED':
        return <Badge variant="warning" dot>{status}</Badge>;
      case 'COMPLETED':
        return <Badge variant="success" dot>{status}</Badge>;
      case 'CANCELLED':
        return <Badge variant="error" dot>{status}</Badge>;
      case 'SCHEDULED':
        return <Badge variant="info" dot>{status}</Badge>;
      default:
        return <Badge variant="neutral" dot>{status}</Badge>;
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
        subtitle="Create outbound campaigns, assign AI Agents, import verified lead lists, and monitor sequential execution."
        badge={
          <Badge variant="success" dot>
            Outbound Dispatch
          </Badge>
        }
        actions={
          <>
            <Link href="/dashboard/campaigns/queue">
              <Button variant="outline" size="sm" leftIcon={<Activity className="w-3.5 h-3.5 text-[#EA580C]" />}>
                Live Queue
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={reloadAll}
              disabled={loading}
              leftIcon={<RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#EA580C]' : ''}`} />}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSingleCallModalOpen(true)}
              leftIcon={<PhoneCall className="w-3.5 h-3.5 text-[#EA580C]" />}
            >
              Single Call
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateModal}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Create Campaign
            </Button>
          </>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={reloadAll}>
            Retry
          </Button>
        </div>
      )}

      <Tabs
        value={activeTab}
        onChange={(id) => setActiveTab(id as any)}
        items={[
          { id: 'overview', label: 'Overview', icon: <TrendingUp className="w-3.5 h-3.5" /> },
          { id: 'list', label: 'Campaigns', count: campaigns.length, icon: <ListFilter className="w-3.5 h-3.5" /> },
          { id: 'queue', label: 'Queue & Rules', icon: <Activity className="w-3.5 h-3.5" /> },
          { id: 'results', label: 'Outcomes', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
        ]}
      />

      {/* TAB 1: CAMPAIGN OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card padding="md">
              <span className="text-xs font-medium text-[#71717A]">Total Campaigns</span>
              <div className="mt-1.5 text-2xl font-bold text-[#18181B]">{totalCampaigns}</div>
              <div className="text-[11px] text-[#71717A] mt-1">Across all statuses</div>
            </Card>
            <Card padding="md">
              <span className="text-xs font-medium text-[#71717A]">Active Running</span>
              <div className="mt-1.5 text-2xl font-bold text-[#EA580C]">{runningCampaigns}</div>
              <div className="text-[11px] text-[#71717A] mt-1">Sequential dialer active</div>
            </Card>
            <Card padding="md">
              <span className="text-xs font-medium text-[#71717A]">Assigned Contacts</span>
              <div className="mt-1.5 text-2xl font-bold text-[#18181B]">{totalLeadsAssigned}</div>
              <div className="text-[11px] text-[#71717A] mt-1">Imported for calling</div>
            </Card>
            <Card padding="md">
              <span className="text-xs font-medium text-[#71717A]">Verified Connected</span>
              <div className="mt-1.5 text-2xl font-bold text-[#16A34A]">{totalVerifiedConnected}</div>
              <div className="text-[11px] text-[#71717A] mt-1">{totalCallsDone} total processed</div>
            </Card>
          </div>

          <Card padding="lg" className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#18181B]">
                <Bot className="w-4 h-4 text-[#EA580C]" />
                <span>AI Agent Voice Campaigns</span>
              </div>
              <p className="text-xs text-[#71717A] max-w-xl leading-relaxed">
                Create and run automated calling campaigns directly with your selected AI Agent. Import verified CSV/XLSX contact lists, configure TRAI-compliant dialing schedules, and monitor live sequential execution.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={openCreateModal} leftIcon={<Plus className="w-3.5 h-3.5" />}>
              Create Campaign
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
                  type="text"
                  placeholder="Search campaigns or agent..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  leftIcon={<Search className="w-3.5 h-3.5" />}
                />
              </div>

              <div className="flex items-center gap-1 bg-[#F4F4F5] p-1 rounded-xl border border-[#E4E4E7] text-xs font-medium overflow-x-auto">
                {(['ALL', 'RUNNING', 'PAUSED', 'DRAFT', 'COMPLETED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-[#18181B] text-white shadow-xs'
                        : 'text-[#71717A] hover:text-[#18181B]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1 bg-[#F4F4F5] p-1 rounded-xl border border-[#E4E4E7] self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setListViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  listViewMode === 'cards' ? 'bg-white text-[#18181B] shadow-xs' : 'text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setListViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  listViewMode === 'table' ? 'bg-white text-[#18181B] shadow-xs' : 'text-[#71717A] hover:text-[#18181B]'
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
              title="No campaigns found"
              description="Create your first automated outbound voice campaign to start dialing verified contacts."
              action={
                <Button variant="primary" size="sm" onClick={openCreateModal} leftIcon={<Plus className="w-3.5 h-3.5" />}>
                  Create Campaign
                </Button>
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
                          <Link
                            href={`/dashboard/campaigns/${camp.id}`}
                            className="text-sm font-semibold text-[#18181B] hover:text-[#EA580C] transition-colors inline-flex items-center gap-1.5 max-w-full"
                          >
                            <span className="truncate">{camp.name}</span>
                            <ExternalLink className="w-3 h-3 text-[#71717A] shrink-0" />
                          </Link>
                          <div className="text-xs text-[#71717A] flex items-center gap-1.5 mt-0.5">
                            <Bot className="w-3 h-3 text-[#EA580C] shrink-0" />
                            <span className="truncate">{camp.agent_name}</span>
                          </div>
                        </div>
                        {renderStatusBadge(camp.status)}
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#71717A] font-medium">
                            Progress ({completed} / {total})
                          </span>
                          <span className="font-mono font-semibold text-[#18181B]">{pct}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#F4F4F5] overflow-hidden border border-[#E4E4E7]/60">
                          <div
                            className="h-full rounded-full bg-[#EA580C] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {/* Metrics Row */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E4E4E7] text-center">
                        <div className="p-2 rounded-xl bg-[#FAFAFA]">
                          <div className="text-[10px] text-[#71717A] uppercase font-medium">Leads</div>
                          <div className="text-xs font-bold text-[#18181B] font-mono mt-0.5">{total}</div>
                        </div>
                        <div className="p-2 rounded-xl bg-[#F0FDF4]">
                          <div className="text-[10px] text-[#15803D] uppercase font-medium">Connected</div>
                          <div className="text-xs font-bold text-[#16A34A] font-mono mt-0.5">{verified}</div>
                        </div>
                        <div className="p-2 rounded-xl bg-[#FAFAFA]">
                          <div className="text-[10px] text-[#71717A] uppercase font-medium">Window</div>
                          <div className="text-[11px] font-semibold text-[#18181B] font-mono mt-0.5">
                            {camp.daily_start_time?.slice(0, 5) || '09:00'}-{camp.daily_end_time?.slice(0, 5) || '19:00'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Aligned Action Controls without overflow */}
                    <div className="pt-3 border-t border-[#E4E4E7] flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1 flex-wrap">
                        {camp.status === 'RUNNING' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePauseCampaign(camp.id)}
                            title="Pause Campaign"
                            className="h-7 px-2 text-[11px] border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]"
                            leftIcon={<Pause className="w-3 h-3" />}
                          >
                            Pause
                          </Button>
                        ) : camp.status !== 'COMPLETED' && camp.status !== 'CANCELLED' ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleStartCampaign(camp.id)}
                            title="Start / Resume Campaign"
                            className="h-7 px-2 text-[11px]"
                            leftIcon={<Play className="w-3 h-3" />}
                          >
                            Start
                          </Button>
                        ) : null}

                        {camp.status !== 'COMPLETED' && camp.status !== 'CANCELLED' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleCancelCampaign(camp.id)}
                            title="Cancel Campaign"
                            className="h-7 px-2 text-[11px]"
                          >
                            <XCircle className="w-3 h-3 text-[#DC2626]" />
                          </Button>
                        )}

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleReconcileCampaign(camp.id)}
                          loading={reconcilingId === camp.id}
                          title="Reconcile Queue & Call Status"
                          className="h-7 px-2 text-[11px]"
                        >
                          <RefreshCw className="w-3 h-3 text-[#71717A]" />
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openCampaignDetails(camp)}
                          title="Import CSV/XLSX Leads"
                          className="h-7 px-2 text-[11px]"
                          leftIcon={<FileSpreadsheet className="w-3 h-3 text-[#EA580C]" />}
                        >
                          CSV
                        </Button>
                      </div>

                      <div className="flex items-center gap-1">
                        <a
                          href={`/api/campaigns/${camp.id}/leads/export/xlsx`}
                          className="h-7 px-2 inline-flex items-center gap-1 rounded-[10px] border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[11px] font-medium text-[#18181B]"
                          title="Export XLSX"
                        >
                          <Download className="w-3 h-3 text-[#16A34A]" />
                          XLSX
                        </a>
                        <a
                          href={`/api/campaigns/${camp.id}/leads/export/json`}
                          className="h-7 px-2 inline-flex items-center gap-1 rounded-[10px] border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[11px] font-medium text-[#18181B]"
                          title="Export JSON"
                        >
                          <FileJson className="w-3 h-3 text-[#2563EB]" />
                          JSON
                        </a>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteCampaign(camp.id)}
                          title="Delete Campaign"
                          className="h-7 px-1.5 text-[#71717A] hover:text-[#DC2626]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E4E4E7] overflow-hidden shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[#71717A] uppercase font-semibold text-[11px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Campaign Name</th>
                      <th className="py-3 px-4">Assigned Agent</th>
                      <th className="py-3 px-4">Progress</th>
                      <th className="py-3 px-4">Connected</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]">
                    {filteredCampaigns.map((camp) => {
                      const { total, completed, pct } = getCampaignProgress(camp);
                      return (
                        <tr key={camp.id} className="hover:bg-[#FAFAFA] transition-colors">
                          <td className="py-3.5 px-4 font-semibold text-[#18181B]">
                            <Link
                              href={`/dashboard/campaigns/${camp.id}`}
                              className="hover:text-[#EA580C] transition-colors inline-flex items-center gap-1.5"
                            >
                              <span>{camp.name}</span>
                              <ExternalLink className="w-3 h-3 text-[#71717A]" />
                            </Link>
                          </td>
                          <td className="py-3.5 px-4 text-[#18181B]">{camp.agent_name}</td>
                          <td className="py-3.5 px-4 min-w-[160px]">
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="text-[#71717A]">
                                {completed} / {total}
                              </span>
                              <span className="font-mono font-semibold text-[#18181B]">{pct}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[#F4F4F5] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#EA580C]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-semibold text-[#16A34A]">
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
                                  title="Pause Campaign"
                                  className="h-7 px-2"
                                >
                                  <Pause className="w-3.5 h-3.5 text-[#D97706]" />
                                </Button>
                              ) : camp.status !== 'COMPLETED' && camp.status !== 'CANCELLED' ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleStartCampaign(camp.id)}
                                  title="Start / Resume Campaign"
                                  className="h-7 px-2"
                                >
                                  <Play className="w-3.5 h-3.5 text-[#16A34A]" />
                                </Button>
                              ) : null}
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleReconcileCampaign(camp.id)}
                                loading={reconcilingId === camp.id}
                                title="Reconcile"
                                className="h-7 px-2"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-[#71717A]" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openCampaignDetails(camp)}
                                className="h-7 px-2.5 text-[11px]"
                              >
                                CSV
                              </Button>
                              <a
                                href={`/api/campaigns/${camp.id}/leads/export/xlsx`}
                                className="h-7 px-2 inline-flex items-center rounded-[10px] border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[11px] font-medium text-[#18181B]"
                                title="Export XLSX"
                              >
                                XLSX
                              </a>
                              <a
                                href={`/api/campaigns/${camp.id}/leads/export/json`}
                                className="h-7 px-2 inline-flex items-center rounded-[10px] border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-[11px] font-medium text-[#18181B]"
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
                                title="Delete Campaign"
                                className="h-7 px-2 text-[#71717A] hover:text-[#DC2626]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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

      {/* TAB 3: QUEUE & EXECUTION */}
      {activeTab === 'queue' && (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#EA580C]" />
              <h3 className="text-sm font-semibold text-[#18181B]">
                Queue &amp; Rate-Limiting Execution
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success" dot>
                TRAI &amp; Telecom Compliant
              </Badge>
              <Link href="/dashboard/campaigns/queue">
                <Button variant="outline" size="sm">
                  Open Live Queue Monitor
                </Button>
              </Link>
            </div>
          </div>

          <p className="text-xs text-[#71717A] leading-relaxed">
            The outbound scheduler strictly honors the Indian regulatory calling window (09:00 AM - 07:00 PM IST Monday through Saturday). Calls are dispatched sequentially with concurrency controls, anti-duplicate E.164 protection, and automated retry delay backoff.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A] font-medium">Concurrency Cap</div>
              <div className="text-base font-bold text-[#18181B] mt-0.5">5 Simultaneous Lines</div>
              <div className="text-[11px] text-[#71717A] mt-0.5">Per-organization safety limit</div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A] font-medium">Duplicate Protection</div>
              <div className="text-base font-bold text-[#16A34A] mt-0.5">Active E.164 De-dupe</div>
              <div className="text-[11px] text-[#71717A] mt-0.5">Zero accidental double dials</div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A] font-medium">Retry Interval</div>
              <div className="text-base font-bold text-[#18181B] mt-0.5">30 Minutes Delay</div>
              <div className="text-[11px] text-[#71717A] mt-0.5">For busy / unanswered calls</div>
            </div>
          </div>
        </Card>
      )}

      {/* TAB 4: CAMPAIGN RESULTS */}
      {activeTab === 'results' && (
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#18181B]">
              Campaign Outcomes &amp; Conversion
            </h3>
            <span className="text-xs text-[#71717A]">Aggregate performance metrics</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A] font-medium">Completed Talks</div>
              <div className="text-lg font-bold text-[#18181B] mt-0.5">{totalCallsDone}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A] font-medium">Connected Rate</div>
              <div className="text-lg font-bold text-[#16A34A] mt-0.5">
                {totalLeadsAssigned > 0
                  ? ((totalCallsDone / totalLeadsAssigned) * 100).toFixed(1)
                  : '0.0'}
                %
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A] font-medium">Completed Campaigns</div>
              <div className="text-lg font-bold text-[#18181B] mt-0.5">
                {campaigns.filter((c) => c.status === 'COMPLETED').length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A] font-medium">Billing Integrity</div>
              <div className="text-lg font-bold text-[#EA580C] mt-0.5">1:1 Per Call</div>
            </div>
          </div>
        </Card>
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
        title={
          <span className="inline-flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#EA580C]" />
            <span>Create Outbound Campaign</span>
          </span>
        }
        description="Configure your campaign basics, calling window, retry rules, and optional contact list."
        contentClassName="space-y-5"
      >
        {/* Stepper Indicator */}
        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs">
          {[
            { step: 1 as const, label: '1. Basics & Agent' },
            { step: 2 as const, label: '2. Schedule & Retries' },
            { step: 3 as const, label: '3. Contacts (Optional)' },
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
                className={`px-3 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-1.5 ${
                  active
                    ? 'bg-[#18181B] text-white shadow-xs'
                    : done
                    ? 'bg-white text-[#16A34A] border border-[#BBF7D0]'
                    : 'text-[#71717A]'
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
            <FormField label="Campaign Name" required>
              <Input
                type="text"
                required
                value={createName}
                onChange={(e) => {
                  setCreateName(e.target.value);
                  if (createError) setCreateError(null);
                }}
                placeholder="e.g. November High-Priority Leads"
              />
            </FormField>

            <FormField
              label="Assigned AI Agent"
              required
              hint="Select the AI Agent responsible for conducting calls in this campaign."
            >
              {agents.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs space-y-2">
                  <p className="font-semibold">
                    No AI Voice Agents found for this organization.
                  </p>
                  <p>
                    An AI Agent is required to run outbound campaigns and conduct conversations.
                  </p>
                  <Link href="/dashboard/agents/create">
                    <Button variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                      Create AI Agent
                    </Button>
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
          <div className="space-y-4 text-xs">
            <FormField label="Dispatch Mode">
              <div className="grid grid-cols-2 gap-2.5">
                {(['IMMEDIATE', 'SCHEDULED'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setCreateScheduleType(mode)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      createScheduleType === mode
                        ? 'border-[#EA580C] bg-[#FFF7ED] text-[#18181B]'
                        : 'border-[#E4E4E7] bg-white text-[#71717A] hover:bg-[#FAFAFA]'
                    }`}
                  >
                    <div className="font-semibold text-xs text-[#18181B]">{mode}</div>
                    <div className="text-[11px] text-[#71717A] mt-0.5">
                      {mode === 'IMMEDIATE'
                        ? 'Ready for immediate start inside TRAI hours'
                        : 'Respect scheduled calling windows'}
                    </div>
                  </button>
                ))}
              </div>
            </FormField>

            <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-3">
              <div className="font-semibold text-[#18181B] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#EA580C]" />
                <span>TRAI Safe Calling Window (IST)</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Start Time (IST)">
                  <Input
                    type="time"
                    value={createDailyStart}
                    onChange={(e) => setCreateDailyStart(e.target.value)}
                  />
                </FormField>
                <FormField label="End Time (IST)">
                  <Input
                    type="time"
                    value={createDailyEnd}
                    onChange={(e) => setCreateDailyEnd(e.target.value)}
                  />
                </FormField>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-3">
              <div className="font-semibold text-[#18181B]">Concurrency &amp; Retry Rules</div>
              <div className="grid grid-cols-3 gap-3">
                <FormField label="Concurrency">
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    value={createConcurrency}
                    onChange={(e) => setCreateConcurrency(parseInt(e.target.value, 10) || 1)}
                  />
                </FormField>
                <FormField label="Max Attempts">
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={createMaxAttempts}
                    onChange={(e) => setCreateMaxAttempts(parseInt(e.target.value, 10) || 1)}
                  />
                </FormField>
                <FormField label="Retry Delay (min)">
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
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-[#18181B]">
                  <input
                    type="checkbox"
                    checked={createRetryUnanswered}
                    onChange={(e) => setCreateRetryUnanswered(e.target.checked)}
                    className="rounded border-[#D4D4D8] text-[#EA580C] focus:ring-[#EA580C]"
                  />
                  Retry on No Answer
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-[#18181B]">
                  <input
                    type="checkbox"
                    checked={createRetryBusy}
                    onChange={(e) => setCreateRetryBusy(e.target.checked)}
                    className="rounded border-[#D4D4D8] text-[#EA580C] focus:ring-[#EA580C]"
                  />
                  Retry on Busy
                </label>
              </div>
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
              className="p-6 border-2 border-dashed border-[#E4E4E7] hover:border-[#EA580C] bg-[#FAFAFA] hover:bg-[#FFF7ED]/50 rounded-2xl text-center cursor-pointer transition-all"
            >
              <FileSpreadsheet className="w-8 h-8 text-[#EA580C] mx-auto mb-2" />
              <div className="font-semibold text-[#18181B]">
                {createSelectedFile
                  ? `${createSelectedFile.name} (${formatFileSize(createSelectedFile.size)})`
                  : 'Click to upload Excel (.xlsx, .xls) or CSV (.csv) contacts'}
              </div>
              <p className="text-[11px] text-[#71717A] mt-1">
                Optional: You can also import contacts after creating the campaign.
              </p>
            </div>

            {createCsvError && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]">
                {createCsvError}
              </div>
            )}

            {createCsvValidation && createCsvValidation.valid && (
              <div className="border border-[#E4E4E7] rounded-xl overflow-hidden bg-white">
                <div className="px-3 py-2 bg-[#FAFAFA] border-b border-[#E4E4E7] flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#18181B] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                    Detected {createCsvValidation.totalRows} contact row(s)
                  </span>
                  <span className="text-[#71717A]">
                    Preview ({createCsvValidation.previewRows.length} rows)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[10px] font-semibold text-[#71717A] uppercase">
                      <tr>
                        <th className="py-2 px-3">Name</th>
                        <th className="py-2 px-3">Phone</th>
                        <th className="py-2 px-3">Company</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4E7]">
                      {createCsvValidation.previewRows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium text-[#18181B]">{row.name}</td>
                          <td className="py-2 px-3 font-mono text-[#71717A]">{row.phone}</td>
                          <td className="py-2 px-3 text-[#71717A]">{row.company || '—'}</td>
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
                      setCreateError('Please select an assigned AI Agent.');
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
                Next Step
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
                  ? `Create & Import ${createCsvValidation.totalRows} Contacts`
                  : 'Create Campaign'}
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
                className="p-1 rounded-lg hover:bg-[#F4F4F5] text-[#71717A]"
                title="Back to Campaign Leads"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <FileSpreadsheet className="w-4 h-4 text-[#EA580C]" />
              <span>Import Leads (Excel / CSV)</span>
            </div>
          ) : (
            detailCampaign?.name || 'Campaign Leads'
          )
        }
        description={
          detailCampaign
            ? `Agent: ${detailCampaign.agent_name} • ${campaignLeads.length} leads assigned`
            : undefined
        }
        contentClassName="space-y-4 text-xs"
      >
        {detailCampaign && detailModalView === 'upload_csv' ? (
          importResults ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
                  <span>Import Processing Completed</span>
                </div>
                <p className="text-xs">
                  The contact file has been processed and associations saved.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] text-center">
                  <div className="text-[10px] text-[#71717A] uppercase font-semibold">Total Rows</div>
                  <div className="text-lg font-bold text-[#18181B] mt-0.5">{importResults.totalRows}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-center">
                  <div className="text-[10px] text-[#15803D] uppercase font-semibold">Imported</div>
                  <div className="text-lg font-bold text-[#16A34A] mt-0.5">{importResults.importedCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-center">
                  <div className="text-[10px] text-[#1D4ED8] uppercase font-semibold">Reused</div>
                  <div className="text-lg font-bold text-[#2563EB] mt-0.5">{importResults.reusedCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-center">
                  <div className="text-[10px] text-[#B45309] uppercase font-semibold">Duplicates</div>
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
                    ? 'border-[#EA580C] bg-[#FFF7ED]'
                    : 'border-[#E4E4E7] bg-[#FAFAFA] hover:border-[#EA580C]'
                }`}
              >
                <FileSpreadsheet
                  className={`w-8 h-8 mx-auto mb-2 ${
                    isDragging ? 'text-[#EA580C]' : 'text-[#71717A]'
                  }`}
                />
                <div className="font-semibold text-xs text-[#18181B]">
                  {selectedFile
                    ? 'Click to replace or drag in another spreadsheet'
                    : 'Click to browse or drag and drop your Excel or CSV file'}
                </div>
                <div className="text-[11px] text-[#71717A] mt-1">
                  Supports Excel (.xlsx, .xls) and CSV (.csv) files
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs space-y-1.5">
                <div className="font-semibold text-[#18181B]">Spreadsheet Column Guidelines</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-white border border-[#FED7AA]">
                    <span className="font-semibold text-[#15803D]">Required:</span>{' '}
                    Customer Name &amp; Phone Number
                    <p className="text-[10px] text-[#71717A] mt-0.5">
                      Headers: Name, Full Name, Phone, Mobile
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#FED7AA]">
                    <span className="font-semibold text-[#1D4ED8]">Optional:</span>{' '}
                    Email, Company, Location
                    <p className="text-[10px] text-[#71717A] mt-0.5">
                      Headers: Email, Company, City, Notes
                    </p>
                  </div>
                </div>
              </div>

              {selectedFile && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-4 h-4 text-[#EA580C]" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-[#18181B] truncate">
                          {selectedFile.name}
                        </span>
                        <Badge variant={selectedFile.name.toLowerCase().includes('.xls') ? 'success' : 'info'}>
                          {selectedFile.name.toLowerCase().includes('.xls') ? 'Excel' : 'CSV'}
                        </Badge>
                      </div>
                      <div className="text-[10px] text-[#71717A]">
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
                    <div className="font-semibold">Validation Error</div>
                    <div className="text-[11px] mt-0.5">{uploadError}</div>
                  </div>
                </div>
              )}

              {validation && validation.valid && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="font-semibold text-[#18181B] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Detected {validation.totalRows} contact row(s)</span>
                    </div>
                    <span className="text-[#71717A]">
                      Columns: {validation.nameColumn}, {validation.phoneColumn}
                    </span>
                  </div>

                  <div className="border border-[#E4E4E7] rounded-xl overflow-hidden bg-white">
                    <div className="p-2 bg-[#FAFAFA] border-b border-[#E4E4E7] text-[10px] uppercase font-semibold text-[#71717A] tracking-wider">
                      Preview (First {validation.previewRows.length} rows)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[10px] font-semibold text-[#71717A] uppercase">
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
                        <tbody className="divide-y divide-[#E4E4E7]">
                          {validation.previewRows.map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-2 px-3 font-medium text-[#18181B]">{row.name}</td>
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
                title="No leads currently in this campaign"
                description="Import an Excel or CSV contact list to populate this campaign."
              />
            ) : (
              <div className="overflow-x-auto border border-[#E4E4E7] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[#71717A] uppercase font-semibold text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3">Lead Name</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">AI Temperature</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Attempts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]">
                    {campaignLeads.map((lead) => {
                      const temp = (lead.lead_temperature || lead.qualification_status || '').toUpperCase();
                      return (
                        <tr key={lead.id} className="hover:bg-[#FAFAFA]">
                          <td className="py-2.5 px-3 font-semibold text-[#18181B]">
                            {lead.full_name}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-[#71717A]">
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
