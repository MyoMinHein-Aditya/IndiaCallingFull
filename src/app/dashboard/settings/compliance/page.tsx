'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Lock,
  Clock,
  Phone,
  FileText,
  UserX,
  Trash2,
  CheckCircle2,
  XCircle,
  Search,
  Plus,
  Info,
} from 'lucide-react';
import {
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Tabs,
  DataTable,
  Modal,
  FormField,
  Input,
  Textarea,
  Select,
  Button,
  Badge,
  EmptyState,
  SectionSkeleton,
  useToast,
  useConfirm,
} from '@/components/ui';
import type { DataTableColumn, TabItem } from '@/components/ui';
import { formatEventDate, formatEventDateTime } from '@/lib/utils/dateTime';
import { useAuth } from '@/components/auth/AuthProvider';

interface SuppressionItem {
  id: string;
  phone: string;
  maskedPhone?: string;
  reason: string;
  source: string;
  created_at: string;
}

interface ConsentRecord {
  id: string;
  phone: string;
  maskedPhone?: string;
  consent_status: string;
  consent_source: string;
  consent_scope: string;
  proof_reference?: string;
  recorded_at: string;
}

interface DeletionRequest {
  id: string;
  customer_phone: string;
  maskedPhone?: string;
  customer_email?: string;
  status: string;
  reason: string;
  statutory_retention_notes?: string;
}

function sentence(value?: string | null) {
  const t = (value || '').replace(/_/g, ' ').toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export default function ComplianceSettingsPage() {
  const { user, organization, membership, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('TELECOM');

  // Settings State
  const [settings, setSettings] = useState<any>({
    dltEntityId: '',
    dltTelemarketerId: '',
    dltHeaderId: '',
    dltRegistrationStatus: 'PENDING',
    aiDisclosureEnabled: true,
    aiDisclosureText: 'Namaste, this is an automated AI calling assistant from {{organization_name}}.',
    callRecordingNoticeEnabled: true,
    callRecordingNoticeText:
      'This call is recorded for quality, service training, and regulatory compliance purposes.',
    recordingConsentMode: 'MANDATORY_NOTICE',
    defaultCallingCategory: 'SERVICE_IMPLICIT',
    enforceTraiHours: true,
    sundayCallingEnabled: false,
    nationalHolidaysRestricted: true,
    dataRetentionDays: 180,
    telephonyCdrStatutoryRetentionDays: 730,
    dpdpDpoContact: '',
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Calling Eligibility Checker State
  const [checkPhone, setCheckPhone] = useState('');
  const [checkCategory, setCheckCategory] = useState<
    'PROMOTIONAL' | 'SERVICE_IMPLICIT' | 'SERVICE_EXPLICIT' | 'TRANSACTIONAL'
  >('SERVICE_IMPLICIT');
  const [checking, setChecking] = useState(false);
  const [eligibilityResult, setEligibilityResult] = useState<any>(null);

  // Suppression State
  const [suppressionList, setSuppressionList] = useState<SuppressionItem[]>([]);
  const [suppressionSearch, setSuppressionSearch] = useState('');
  const [showAddSuppressionModal, setShowAddSuppressionModal] = useState(false);
  const [newSuppression, setNewSuppression] = useState({
    phone: '',
    reason: 'CUSTOMER_OPT_OUT',
    notes: '',
  });

  // Consent Records State
  const [consentRecords, setConsentRecords] = useState<ConsentRecord[]>([]);
  const [showAddConsentModal, setShowAddConsentModal] = useState(false);
  const [newConsent, setNewConsent] = useState({
    phone: '',
    consentStatus: 'CONSENT_GRANTED',
    consentSource: 'WEB_FORM',
    consentScope: 'SERVICE_AND_PROMOTIONAL',
    proofReference: '',
  });

  // Deletion Requests State
  const [deletionRequests, setDeletionRequests] = useState<DeletionRequest[]>([]);
  const [showAddDeletionModal, setShowAddDeletionModal] = useState(false);
  const [newDeletion, setNewDeletion] = useState({
    customerPhone: '',
    customerEmail: '',
    reason: '',
  });

  useEffect(() => {
    async function loadData() {
      if (!organization || !user) return;
      try {
        const [settRes, supRes, conRes, delRes] = await Promise.all([
          fetch('/api/compliance/settings'),
          fetch('/api/compliance/suppression?limit=50'),
          fetch('/api/compliance/consent?limit=50'),
          fetch('/api/compliance/deletion'),
        ]);

        if (settRes.ok) {
          const data = await settRes.json();
          if (data.settings) setSettings(data.settings);
        }
        if (supRes.ok) {
          const data = await supRes.json();
          setSuppressionList(data.items || []);
        }
        if (conRes.ok) {
          const data = await conRes.json();
          setConsentRecords(data.records || []);
        }
        if (delRes.ok) {
          const data = await delRes.json();
          setDeletionRequests(data.requests || []);
        }
      } catch (err) {
        console.error('Failed to load compliance data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [organization, user]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/compliance/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update compliance settings');

      toast.success('Compliance settings saved successfully');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error saving compliance settings';
      toast.error(msg);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCheckEligibility = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkPhone.trim()) {
      toast.error('Please enter a phone number to evaluate');
      return;
    }
    setChecking(true);
    try {
      const res = await fetch('/api/compliance/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: checkPhone, category: checkCategory }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Check failed');
      setEligibilityResult(data.result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error running eligibility check';
      toast.error(msg);
    } finally {
      setChecking(false);
    }
  };

  const handleAddSuppression = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/compliance/suppression', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSuppression),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add contact');

      toast.success('Number added to suppression list');
      setShowAddSuppressionModal(false);
      setNewSuppression({ phone: '', reason: 'CUSTOMER_OPT_OUT', notes: '' });

      const refetch = await fetch('/api/compliance/suppression');
      if (refetch.ok) {
        const d = await refetch.json();
        setSuppressionList(d.items || []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error adding suppression contact';
      toast.error(msg);
    }
  };

  const handleRemoveSuppression = async (phone: string) => {
    const agreed = await confirm({
      title: 'Remove from Suppression',
      message: `Are you sure you want to remove ${phone} from the suppression list?`,
      confirmText: 'Remove',
      variant: 'warning',
    });
    if (!agreed) return;
    try {
      const res = await fetch(`/api/compliance/suppression?phone=${encodeURIComponent(phone)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to remove from suppression');

      toast.success('Number removed from suppression list');
      setSuppressionList((prev) => prev.filter((i) => i.phone !== phone));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error removing contact';
      toast.error(msg);
    }
  };

  const handleAddConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/compliance/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newConsent),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to log consent');

      toast.success('Consent artifact recorded successfully');
      setShowAddConsentModal(false);
      setNewConsent({
        phone: '',
        consentStatus: 'CONSENT_GRANTED',
        consentSource: 'WEB_FORM',
        consentScope: 'SERVICE_AND_PROMOTIONAL',
        proofReference: '',
      });

      const refetch = await fetch('/api/compliance/consent');
      if (refetch.ok) {
        const d = await refetch.json();
        setConsentRecords(d.records || []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error recording consent';
      toast.error(msg);
    }
  };

  const handleAddDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/compliance/deletion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newDeletion),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit request');

      toast.success('DPDP Erasure request registered');
      setShowAddDeletionModal(false);
      setNewDeletion({ customerPhone: '', customerEmail: '', reason: '' });

      const refetch = await fetch('/api/compliance/deletion');
      if (refetch.ok) {
        const d = await refetch.json();
        setDeletionRequests(d.requests || []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error submitting request';
      toast.error(msg);
    }
  };

  const handleProcessDeletion = async (requestId: string, action: 'APPROVE_PURGE' | 'REJECT') => {
    const agreed = await confirm({
      title: action === 'APPROVE_PURGE' ? 'Approve DPDP Data Erasure' : 'Reject Data Erasure',
      message:
        action === 'APPROVE_PURGE'
          ? 'Approve and purge prospect personal information under DPDP Act 2023? Statutory CDR duration will remain anonymized.'
          : 'Reject this data deletion request?',
      confirmText: action === 'APPROVE_PURGE' ? 'Approve & Purge' : 'Reject Request',
      variant: action === 'APPROVE_PURGE' ? 'danger' : 'primary',
    });
    if (!agreed) return;

    try {
      const res = await fetch('/api/compliance/deletion', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to process request');

      toast.success(
        action === 'APPROVE_PURGE' ? 'Personal data purged under DPDP rules' : 'Request rejected'
      );
      const refetch = await fetch('/api/compliance/deletion');
      if (refetch.ok) {
        const d = await refetch.json();
        setDeletionRequests(d.requests || []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error processing deletion';
      toast.error(msg);
    }
  };

  if (authLoading || !user || !organization || !membership || loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
        <SectionSkeleton />
        <SectionSkeleton />
      </div>
    );
  }

  const filteredSuppression = suppressionList.filter((item) => {
    if (!suppressionSearch.trim()) return true;
    const q = suppressionSearch.trim().toLowerCase();
    return (
      item.phone?.toLowerCase().includes(q) ||
      item.maskedPhone?.toLowerCase().includes(q) ||
      item.reason?.toLowerCase().includes(q)
    );
  });

  const tabItems: TabItem[] = [
    { id: 'TELECOM', label: 'Rules and DLT', icon: <Clock className="w-3.5 h-3.5" aria-hidden="true" /> },
    {
      id: 'SUPPRESSION',
      label: 'Do-not-call list',
      icon: <UserX className="w-3.5 h-3.5" />,
      count: suppressionList.length,
    },
    {
      id: 'CONSENT',
      label: 'Consent records',
      icon: <FileText className="w-3.5 h-3.5" />,
      count: consentRecords.length,
    },
    {
      id: 'DPDP',
      label: 'Deletion requests',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      count: deletionRequests.length,
    },
  ];

  const suppressionColumns: DataTableColumn<SuppressionItem>[] = [
    {
      key: 'phone',
      header: 'Phone number',
      render: (item) => (
        <span className="font-mono text-xs font-semibold text-[#17150F]">
          {item.maskedPhone || item.phone}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (item) => <Badge variant="error">{sentence(item.reason)}</Badge>,
    },
    {
      key: 'source',
      header: 'Source',
      render: (item) => <span className="text-xs text-[#6E6556]">{item.source}</span>,
    },
    {
      key: 'created_at',
      header: 'Added',
      render: (item) => (
        <span className="text-xs text-[#6E6556]">{formatEventDate(item.created_at)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleRemoveSuppression(item.phone)}
          className="text-[#C62828] hover:text-[#A61F1F] hover:bg-[#FDF1EF]"
        >
          Remove
        </Button>
      ),
    },
  ];

  const consentColumns: DataTableColumn<ConsentRecord>[] = [
    {
      key: 'phone',
      header: 'Phone number',
      render: (c) => (
        <span className="font-mono text-xs font-semibold text-[#17150F]">
          {c.maskedPhone || c.phone}
        </span>
      ),
    },
    {
      key: 'consent_status',
      header: 'Status',
      render: (c) => (
        <Badge variant={c.consent_status === 'CONSENT_GRANTED' ? 'success' : 'neutral'} dot>
          {c.consent_status}
        </Badge>
      ),
    },
    {
      key: 'consent_source',
      header: 'Source',
      render: (c) => <span className="text-xs text-[#17150F]">{c.consent_source}</span>,
    },
    {
      key: 'consent_scope',
      header: 'Scope',
      render: (c) => <span className="text-xs text-[#6E6556]">{c.consent_scope}</span>,
    },
    {
      key: 'proof_reference',
      header: 'Proof reference',
      render: (c) => (
        <span className="font-mono text-[11px] text-[#6E6556]">
          {c.proof_reference || 'DIRECT_CONFIRMATION'}
        </span>
      ),
    },
    {
      key: 'recorded_at',
      header: 'Recorded',
      render: (c) => (
        <span className="text-xs text-[#6E6556]">{formatEventDateTime(c.recorded_at)}</span>
      ),
    },
  ];

  const deletionColumns: DataTableColumn<DeletionRequest>[] = [
    {
      key: 'customer_phone',
      header: 'Customer',
      render: (req) => (
        <div>
          <div className="font-mono text-xs font-semibold text-[#17150F]">
            {req.maskedPhone || req.customer_phone}
          </div>
          {req.customer_email && (
            <div className="text-[11px] text-[#6E6556]">{req.customer_email}</div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (req) => (
        <Badge
          variant={
            req.status === 'COMPLETED'
              ? 'success'
              : req.status === 'REJECTED'
                ? 'error'
                : 'warning'
          }
          dot
        >
          {req.status}
        </Badge>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (req) => (
        <span className="text-xs text-[#6E6556] max-w-xs truncate block">{req.reason}</span>
      ),
    },
    {
      key: 'statutory_retention_notes',
      header: 'Retention notes',
      render: (req) => (
        <span className="text-[11px] text-[#6E6556] max-w-xs block">
          {req.statutory_retention_notes ||
            (req.status === 'PENDING' ? 'Pending compliance review' : '—')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (req) =>
        req.status === 'PENDING' ? (
          <div className="inline-flex items-center gap-1.5">
            <Button
              variant="danger"
              size="sm"
              onClick={() => handleProcessDeletion(req.id, 'APPROVE_PURGE')}
            >
              Purge PII
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleProcessDeletion(req.id, 'REJECT')}
            >
              Reject
            </Button>
          </div>
        ) : (
          <span className="text-xs text-[#6E6556]">Processed</span>
        ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 pb-12">
      <PageHeader
        title="Compliance"
        subtitle="Calling hours, do-not-call list, consent records and data deletion requests under TRAI TCCCPR rules and the DPDP Act."
        breadcrumbs={[
          { label: 'Settings', href: '/dashboard/settings' },
          { label: 'Compliance' },
        ]}
      />

      {/* Regulatory Disclaimer Banner */}
      <div className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#E6DFD1] flex items-start gap-3">
        <Info className="w-4 h-4 text-[#2F5E8C] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs text-[#6E6556] leading-relaxed">
          These tools help you follow TRAI TCCCPR 2018 and the DPDP Act 2023, but passing them is not legal advice
          or certification. Your organization remains responsible for DLT registration and for obtaining consent.
        </p>
      </div>

      {/* What the server enforces today */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
              What is enforced on every call
            </CardTitle>
            <CardDescription>
              These checks run on the server before a call is placed. Workspace users cannot turn them off.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 text-sm">
            <div>
              <dt className="font-medium text-[#17150F]">Calling window: 9:00 am to 9:00 pm IST</dt>
              <dd className="mt-1 text-[#6E6556] leading-relaxed">
                Single calls, agent test calls and campaign calls are refused outside this window. Campaigns pause
                and resume when the window opens.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-[#17150F]">National holidays</dt>
              <dd className="mt-1 text-[#6E6556] leading-relaxed">
                Non-transactional calls are blocked on Republic Day, Independence Day and Gandhi Jayanti.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-[#17150F]">Do-not-call list</dt>
              <dd className="mt-1 text-[#6E6556] leading-relaxed">
                Campaigns skip any number on your do-not-call list, any lead marked DNC and any lead whose consent
                was revoked. Adding a number here also marks matching leads as DNC.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-[#17150F]">AI disclosure</dt>
              <dd className="mt-1 text-[#6E6556] leading-relaxed">
                Your agents always say they are an AI assistant. You can edit the wording, not switch it off.
              </dd>
            </div>
          </dl>
          <p className="mt-5 pt-4 border-t border-[#E6DFD1] text-xs text-[#6E6556] leading-relaxed">
            The eligibility check below also applies stricter rules by call category (for example 10:00 am to 7:00
            pm and recorded opt-in consent for promotional calls, and DLT registration). Use it to check a number
            before calling.
          </p>
        </CardContent>
      </Card>

      {/* Interactive Calling Eligibility Simulator Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
            <div>
              <CardTitle>Check a number before calling</CardTitle>
              <CardDescription>Runs every rule for the chosen category at the current time in IST. Nothing is dialled.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCheckEligibility}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-5">
              <FormField label="Indian mobile number">
                <Input
                  type="text"
                  value={checkPhone}
                  onChange={(e) => setCheckPhone(e.target.value)}
                  placeholder="+91 98765 43210 or 10-digit mobile"
                />
              </FormField>
            </div>

            <div className="sm:col-span-4">
              <FormField label="Call category">
                <Select
                  value={checkCategory}
                  onChange={(e) => setCheckCategory(e.target.value as typeof checkCategory)}
                  options={[
                    {
                      value: 'PROMOTIONAL',
                      label: 'Promotional (10 am to 7 pm, needs opt-in)',
                    },
                    {
                      value: 'SERVICE_IMPLICIT',
                      label: 'Service, implicit consent (8 am to 9 pm)',
                    },
                    {
                      value: 'SERVICE_EXPLICIT',
                      label: 'Service, explicit consent (9 am to 8 pm)',
                    },
                    {
                      value: 'TRANSACTIONAL',
                      label: 'Transactional (any time)',
                    },
                  ]}
                />
              </FormField>
            </div>

            <div className="sm:col-span-3">
              <Button
                type="submit"
                variant="secondary"
                size="md"
                fullWidth
                loading={checking}
                leftIcon={!checking ? <ShieldCheck className="w-4 h-4" /> : undefined}
              >
                Check number
              </Button>
            </div>
          </form>

          {eligibilityResult && (
            <div className="mt-4 p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {eligibilityResult.isEligible ? (
                  <Badge variant="success" size="md" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                    Allowed to call now
                  </Badge>
                ) : (
                  <Badge variant="error" size="md" icon={<XCircle className="w-3.5 h-3.5" />}>
                    Blocked: {sentence(eligibilityResult.status.replace(/^BLOCKED_/, ''))}
                  </Badge>
                )}
                <span className="text-xs font-mono font-medium text-[#17150F]">
                  Checked at {eligibilityResult.details.currentIstTime}
                </span>
              </div>

              <p className="text-xs text-[#17150F] font-medium">{eligibilityResult.reason}</p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-3 border-t border-[#E6DFD1]">
                <div>
                  <span className="text-[#6E6556] block text-[11px]">Permitted window</span>
                  <span className="font-semibold text-[#17150F]">
                    {eligibilityResult.details.permittedTimeWindow}
                  </span>
                </div>
                <div>
                  <span className="text-[#6E6556] block text-[11px]">Do-not-call list</span>
                  <span
                    className={`font-semibold ${
                      eligibilityResult.details.dndSuppressed
                        ? 'text-[#C62828]'
                        : 'text-[#138A4B]'
                    }`}
                  >
                    {eligibilityResult.details.dndSuppressed ? 'On the list' : 'Not on the list'}
                  </span>
                </div>
                <div>
                  <span className="text-[#6E6556] block text-[11px]">Consent</span>
                  <span className="font-semibold text-[#17150F]">
                    {sentence(eligibilityResult.details.consentStatus)}
                  </span>
                </div>
                <div>
                  <span className="text-[#6E6556] block text-[11px]">DLT registration</span>
                  <span className="font-semibold text-[#17150F]">
                    {sentence(eligibilityResult.details.dltStatus)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs
        items={tabItems}
        value={activeTab}
        onChange={setActiveTab}
        ariaLabel="Compliance sections"
      />

      {/* TAB 1: Telecom & DLT Settings */}
      {activeTab === 'TELECOM' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>DLT registration</CardTitle>
                <CardDescription>
                  Your Principal Entity ID, telemarketer ID and header from the carrier DLT portal. Promotional
                  calls need these.
                </CardDescription>
              </div>
              <Badge
                variant={settings.dltRegistrationStatus === 'REGISTERED' ? 'success' : 'warning'}
                dot
              >
                {sentence(settings.dltRegistrationStatus)}
              </Badge>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Principal Entity ID (PE-ID)">
                <Input
                  type="text"
                  value={settings.dltEntityId || ''}
                  onChange={(e) => setSettings({ ...settings, dltEntityId: e.target.value })}
                  placeholder="e.g. 17011599988877"
                  className="font-mono"
                />
              </FormField>

              <FormField label="Telemarketer ID (TM-ID)">
                <Input
                  type="text"
                  value={settings.dltTelemarketerId || ''}
                  onChange={(e) => setSettings({ ...settings, dltTelemarketerId: e.target.value })}
                  placeholder="e.g. 17021588877766"
                  className="font-mono"
                />
              </FormField>

              <FormField label="Header or CLI">
                <Input
                  type="text"
                  maxLength={11}
                  value={settings.dltHeaderId || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, dltHeaderId: e.target.value.toUpperCase() })
                  }
                  placeholder="e.g. INDCAL or 140XXX"
                  className="font-mono uppercase"
                />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>What callers hear</CardTitle>
                <CardDescription>The AI disclosure and the call recording notice your agents read out.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-[#6E6556]" aria-hidden="true" />
                    <label htmlFor="ai-disclosure-text" className="text-xs font-semibold text-[#17150F]">
                      AI disclosure
                    </label>
                  </div>
                  <Badge variant="neutral">Always on</Badge>
                </div>
                <Textarea
                  id="ai-disclosure-text"
                  rows={2}
                  value={settings.aiDisclosureText}
                  onChange={(e) => setSettings({ ...settings, aiDisclosureText: e.target.value })}
                />
                <p className="text-[11px] text-[#6E6556]">
                  Your agents say this when the call is answered. You can change the wording but not turn it
                  off.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span id="recording-notice-label" className="text-xs font-semibold text-[#17150F]">
                    Call recording notice
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <span className="sr-only">Read the call recording notice</span>
                    <input
                      type="checkbox"
                      checked={settings.callRecordingNoticeEnabled}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          callRecordingNoticeEnabled: e.target.checked,
                        })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-[#D6CCB9] peer-focus-visible:ring-2 peer-focus-visible:ring-[#E65C00] peer-focus-visible:ring-offset-2 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#FFFDF8] after:border-[#E6DFD1] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#E65C00]" />
                  </label>
                </div>
                <Textarea
                  rows={2}
                  value={settings.callRecordingNoticeText}
                  onChange={(e) =>
                    setSettings({ ...settings, callRecordingNoticeText: e.target.value })
                  }
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Calling hours and days</CardTitle>
                <CardDescription>Under TRAI TCCCPR 2018.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-[#17150F] block">Calling window</span>
                  <span className="text-[#6E6556] text-[11px]">
                    9 am to 9 pm IST for every call placed. Always on.
                  </span>
                </div>
                <Badge variant="success">On</Badge>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-[#17150F] block">Block promotional calls on Sundays</span>
                  <span className="text-[#6E6556] text-[11px]">Applied by the eligibility check for the promotional category.</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <span className="sr-only">Block promotional calls on Sundays</span>
                  <input
                    type="checkbox"
                    checked={!settings.sundayCallingEnabled}
                    onChange={(e) =>
                      setSettings({ ...settings, sundayCallingEnabled: !e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-[#D6CCB9] peer-focus-visible:ring-2 peer-focus-visible:ring-[#E65C00] peer-focus-visible:ring-offset-2 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#FFFDF8] after:border-[#E6DFD1] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#E65C00]" />
                </label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              loading={savingSettings}
              leftIcon={!savingSettings ? <ShieldCheck className="w-4 h-4" /> : undefined}
            >
              {savingSettings ? 'Saving...' : 'Save compliance settings'}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 2: Suppression & DND List */}
      {activeTab === 'SUPPRESSION' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1 max-w-sm">
              <Input
                type="text"
                value={suppressionSearch}
                onChange={(e) => setSuppressionSearch(e.target.value)}
                placeholder="Search numbers or reasons"
                aria-label="Search the do-not-call list"
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowAddSuppressionModal(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Add number
            </Button>
          </div>

          <DataTable
            columns={suppressionColumns}
            data={filteredSuppression}
            rowKey={(item) => item.id}
            emptyState={
              <EmptyState
                compact
                icon={<UserX className="w-5 h-5" />}
                title={suppressionSearch ? 'No numbers match your search' : 'Your do-not-call list is empty'}
                description="Add numbers that asked not to be called. Campaigns will skip them."
              />
            }
          />
        </div>
      )}

      {/* TAB 3: Consent Records */}
      {activeTab === 'CONSENT' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#6E6556]">
              Proof that a person agreed to be called, with when, how and a reference you can produce if asked.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddConsentModal(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Record consent
            </Button>
          </div>

          <DataTable
            columns={consentColumns}
            data={consentRecords}
            rowKey={(c) => c.id}
            emptyState={
              <EmptyState
                compact
                icon={<FileText className="w-5 h-5" />}
                title="No consent recorded yet"
                description="Promotional calls need recorded opt-in consent. Add a record for each number that agreed."
              />
            }
          />
        </div>
      )}

      {/* TAB 4: DPDP Act 2023 Right to Erasure */}
      {activeTab === 'DPDP' && (
        <div className="space-y-5">
          <Card padding="md" className="flex items-start gap-3">
            <Trash2 className="w-4 h-4 text-[#6E6556] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs space-y-1">
              <h3 className="font-semibold text-sm text-[#17150F]">Right to erasure under the DPDP Act 2023</h3>
              <p className="text-[#6E6556] leading-relaxed">
                Under the Right to Erasure, customers may request deletion of their personal
                identification data. Approving a request immediately purges prospect names,
                conversation notes, and emails from India Calling records, while preserving
                anonymized carrier CDR timestamps and billable call seconds required under mandatory
                DoT/TRAI licensing rules.
              </p>
            </div>
          </Card>

          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-[#17150F]">Requests</h3>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddDeletionModal(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Log a deletion request
            </Button>
          </div>

          <DataTable
            columns={deletionColumns}
            data={deletionRequests}
            rowKey={(req) => req.id}
            emptyState={
              <EmptyState
                compact
                icon={<Trash2 className="w-5 h-5" />}
                title="No deletion requests"
                description="When a person asks you to delete their data, log it here and process it."
              />
            }
          />
        </div>
      )}

      {/* Modal: Add Suppression */}
      <Modal
        open={showAddSuppressionModal}
        onClose={() => setShowAddSuppressionModal(false)}
        size="sm"
        title="Add a number to the do-not-call list"
      >
        <form onSubmit={handleAddSuppression} className="space-y-4">
          <FormField label="Phone number" required>
            <Input
              type="text"
              required
              value={newSuppression.phone}
              onChange={(e) => setNewSuppression({ ...newSuppression, phone: e.target.value })}
              placeholder="+91 98765 43210"
            />
          </FormField>
          <FormField label="Reason">
            <Select
              value={newSuppression.reason}
              onChange={(e) => setNewSuppression({ ...newSuppression, reason: e.target.value })}
              options={[
                { value: 'CUSTOMER_OPT_OUT', label: 'Customer Verbal / Explicit Opt-Out' },
                { value: 'TRAI_DND_REGISTRY', label: 'TRAI National DND Registry' },
                { value: 'VOICE_KEYPRESS_STOP', label: 'Voice DTMF Keypress (9 to Stop)' },
                { value: 'LEGAL_REQUEST', label: 'Legal / Notice Request' },
                { value: 'ADMIN_ACTION', label: 'Administrative Action' },
              ]}
            />
          </FormField>
          <FormField label="Internal notes">
            <Input
              type="text"
              value={newSuppression.notes}
              onChange={(e) => setNewSuppression({ ...newSuppression, notes: e.target.value })}
              placeholder="e.g. Opted out during call turn 3"
            />
          </FormField>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E6DFD1]">
            <Button variant="outline" size="sm" onClick={() => setShowAddSuppressionModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Add to list
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Log Consent */}
      <Modal
        open={showAddConsentModal}
        onClose={() => setShowAddConsentModal(false)}
        size="sm"
        title="Record consent"
      >
        <form onSubmit={handleAddConsent} className="space-y-4">
          <FormField label="Phone number" required>
            <Input
              type="text"
              required
              value={newConsent.phone}
              onChange={(e) => setNewConsent({ ...newConsent, phone: e.target.value })}
              placeholder="+91 98765 43210"
            />
          </FormField>
          <FormField label="How consent was given">
            <Select
              value={newConsent.consentSource}
              onChange={(e) => setNewConsent({ ...newConsent, consentSource: e.target.value })}
              options={[
                { value: 'WEB_FORM', label: 'Web Form / Website Opt-In Checkbox' },
                { value: 'IN_BOUND_CALL', label: 'Inbound Call Customer Request' },
                { value: 'CSV_IMPORT', label: 'CSV Explicit Consent Upload' },
                { value: 'DIGITAL_CONTRACT', label: 'Digital Contract / Agreement' },
                { value: 'PAPER_FORM', label: 'Paper Form / Event Registration' },
              ]}
            />
          </FormField>
          <FormField label="Proof reference">
            <Input
              type="text"
              value={newConsent.proofReference}
              onChange={(e) => setNewConsent({ ...newConsent, proofReference: e.target.value })}
              placeholder="e.g. Lead ID, IP Address or Form Submission ID"
            />
          </FormField>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E6DFD1]">
            <Button variant="outline" size="sm" onClick={() => setShowAddConsentModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Save consent
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add DPDP Erasure Request */}
      <Modal
        open={showAddDeletionModal}
        onClose={() => setShowAddDeletionModal(false)}
        size="sm"
        title="Log a deletion request"
      >
        <form onSubmit={handleAddDeletion} className="space-y-4">
          <FormField label="Customer phone number" required>
            <Input
              type="text"
              required
              value={newDeletion.customerPhone}
              onChange={(e) => setNewDeletion({ ...newDeletion, customerPhone: e.target.value })}
              placeholder="+91 98765 43210"
            />
          </FormField>
          <FormField label="Customer email (optional)">
            <Input
              type="email"
              value={newDeletion.customerEmail}
              onChange={(e) => setNewDeletion({ ...newDeletion, customerEmail: e.target.value })}
              placeholder="customer@example.com"
            />
          </FormField>
          <FormField label="Reason" required>
            <Textarea
              required
              rows={2}
              value={newDeletion.reason}
              onChange={(e) => setNewDeletion({ ...newDeletion, reason: e.target.value })}
              placeholder="Customer exercised Right to Erasure under Section 12 of DPDP Act 2023"
            />
          </FormField>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E6DFD1]">
            <Button variant="outline" size="sm" onClick={() => setShowAddDeletionModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Log request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
