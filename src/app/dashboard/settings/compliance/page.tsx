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
  Scale,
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
    { id: 'TELECOM', label: 'Telecom & DLT Rules', icon: <Clock className="w-3.5 h-3.5" /> },
    {
      id: 'SUPPRESSION',
      label: 'Suppression & DND',
      icon: <UserX className="w-3.5 h-3.5" />,
      count: suppressionList.length,
    },
    {
      id: 'CONSENT',
      label: 'Consent Artifacts',
      icon: <FileText className="w-3.5 h-3.5" />,
      count: consentRecords.length,
    },
    {
      id: 'DPDP',
      label: 'DPDP Right to Erasure',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      count: deletionRequests.length,
    },
  ];

  const suppressionColumns: DataTableColumn<SuppressionItem>[] = [
    {
      key: 'phone',
      header: 'Phone Number',
      render: (item) => (
        <span className="font-mono text-xs font-semibold text-[#18181B]">
          {item.maskedPhone || item.phone}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Suppression Reason',
      render: (item) => <Badge variant="error">{item.reason}</Badge>,
    },
    {
      key: 'source',
      header: 'Source',
      render: (item) => <span className="text-xs text-[#71717A]">{item.source}</span>,
    },
    {
      key: 'created_at',
      header: 'Added On',
      render: (item) => (
        <span className="text-xs text-[#71717A]">{formatEventDate(item.created_at)}</span>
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
          className="text-[#DC2626] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
        >
          Remove
        </Button>
      ),
    },
  ];

  const consentColumns: DataTableColumn<ConsentRecord>[] = [
    {
      key: 'phone',
      header: 'Phone Number',
      render: (c) => (
        <span className="font-mono text-xs font-semibold text-[#18181B]">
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
      render: (c) => <span className="text-xs text-[#18181B]">{c.consent_source}</span>,
    },
    {
      key: 'consent_scope',
      header: 'Scope',
      render: (c) => <span className="text-xs text-[#71717A]">{c.consent_scope}</span>,
    },
    {
      key: 'proof_reference',
      header: 'Proof Reference',
      render: (c) => (
        <span className="font-mono text-[11px] text-[#71717A]">
          {c.proof_reference || 'DIRECT_CONFIRMATION'}
        </span>
      ),
    },
    {
      key: 'recorded_at',
      header: 'Recorded At',
      render: (c) => (
        <span className="text-xs text-[#71717A]">{formatEventDateTime(c.recorded_at)}</span>
      ),
    },
  ];

  const deletionColumns: DataTableColumn<DeletionRequest>[] = [
    {
      key: 'customer_phone',
      header: 'Phone / Customer',
      render: (req) => (
        <div>
          <div className="font-mono text-xs font-semibold text-[#18181B]">
            {req.maskedPhone || req.customer_phone}
          </div>
          {req.customer_email && (
            <div className="text-[11px] text-[#71717A]">{req.customer_email}</div>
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
        <span className="text-xs text-[#71717A] max-w-xs truncate block">{req.reason}</span>
      ),
    },
    {
      key: 'statutory_retention_notes',
      header: 'Statutory Retention Notes',
      render: (req) => (
        <span className="text-[11px] text-[#71717A] max-w-xs block">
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
          <span className="text-xs text-[#71717A]">Processed</span>
        ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 pb-12">
      <PageHeader
        title="Legal & Telecom Regulatory Compliance"
        subtitle="Telecom Regulatory Authority of India (TRAI), DLT Scrubbing, Consent Records & Digital Personal Data Protection."
        breadcrumbs={[
          { label: 'Settings', href: '/dashboard/settings' },
          { label: 'Telecom Compliance' },
        ]}
        badge={
          <Badge variant="orange" icon={<Scale className="w-3 h-3" />}>
            TCCCPR &amp; DPDP 2023
          </Badge>
        }
      />

      {/* Regulatory Disclaimer Banner */}
      <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-3">
        <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
        <div className="text-xs text-[#92400E] leading-relaxed">
          <span className="font-semibold">Regulatory Notice &amp; Professional Legal Disclaimer:</span>{' '}
          India Calling automated compliance tools provide operational guardrails under the Telecom
          Commercial Communications Customer Preference Regulations (TCCCPR, 2018) and the Digital
          Personal Data Protection Act (DPDP Act, 2023). Passing software validation checks does
          not constitute legal certification or professional counsel. Organizations are legally
          responsible for registering Principal Entity IDs on carrier DLT portals and obtaining
          consent.
        </div>
      </div>

      {/* Interactive Calling Eligibility Simulator Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-[#EA580C]" />
            <CardTitle className="text-sm">Pre-Call Regulatory Eligibility Simulator</CardTitle>
          </div>
          <Badge variant="neutral">Asia/Kolkata (IST) Engine</Badge>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCheckEligibility}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-5">
              <FormField label="Recipient Indian Phone Number">
                <Input
                  type="text"
                  value={checkPhone}
                  onChange={(e) => setCheckPhone(e.target.value)}
                  placeholder="+91 98765 43210 or 10-digit mobile"
                />
              </FormField>
            </div>

            <div className="sm:col-span-4">
              <FormField label="Calling Category">
                <Select
                  value={checkCategory}
                  onChange={(e) => setCheckCategory(e.target.value as typeof checkCategory)}
                  options={[
                    {
                      value: 'PROMOTIONAL',
                      label: 'Promotional (10:00 - 19:00 IST, Opt-In)',
                    },
                    {
                      value: 'SERVICE_IMPLICIT',
                      label: 'Service Implicit (08:00 - 21:00 IST)',
                    },
                    {
                      value: 'SERVICE_EXPLICIT',
                      label: 'Service Explicit (09:00 - 20:00 IST)',
                    },
                    {
                      value: 'TRANSACTIONAL',
                      label: 'Transactional (24x7 Critical / OTP)',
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
                Verify Eligibility
              </Button>
            </div>
          </form>

          {eligibilityResult && (
            <div className="mt-4 p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {eligibilityResult.isEligible ? (
                  <Badge variant="success" size="md" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                    ELIGIBLE FOR OUTBOUND DISPATCH
                  </Badge>
                ) : (
                  <Badge variant="error" size="md" icon={<XCircle className="w-3.5 h-3.5" />}>
                    BLOCKED: {eligibilityResult.status}
                  </Badge>
                )}
                <span className="text-xs font-mono font-medium text-[#18181B]">
                  Current Time: {eligibilityResult.details.currentIstTime}
                </span>
              </div>

              <p className="text-xs text-[#18181B] font-medium">{eligibilityResult.reason}</p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-3 border-t border-[#E4E4E7]">
                <div>
                  <span className="text-[#71717A] block text-[11px]">Category Window</span>
                  <span className="font-semibold text-[#18181B]">
                    {eligibilityResult.details.permittedTimeWindow}
                  </span>
                </div>
                <div>
                  <span className="text-[#71717A] block text-[11px]">DND Suppression</span>
                  <span
                    className={`font-semibold ${
                      eligibilityResult.details.dndSuppressed
                        ? 'text-[#DC2626]'
                        : 'text-[#16A34A]'
                    }`}
                  >
                    {eligibilityResult.details.dndSuppressed ? 'SUPPRESSED (DND)' : 'NOT SUPPRESSED'}
                  </span>
                </div>
                <div>
                  <span className="text-[#71717A] block text-[11px]">Consent Status</span>
                  <span className="font-semibold text-[#18181B]">
                    {eligibilityResult.details.consentStatus}
                  </span>
                </div>
                <div>
                  <span className="text-[#71717A] block text-[11px]">DLT Entity Status</span>
                  <span className="font-semibold text-[#18181B]">
                    {eligibilityResult.details.dltStatus}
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
        ariaLabel="Compliance Sections"
      />

      {/* TAB 1: Telecom & DLT Settings */}
      {activeTab === 'TELECOM' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="text-sm">DLT Carrier Registration</CardTitle>
                <CardDescription>
                  TRAI mandate: Principal Entity ID and Telemarketer Header configuration.
                </CardDescription>
              </div>
              <Badge
                variant={settings.dltRegistrationStatus === 'REGISTERED' ? 'success' : 'warning'}
                dot
              >
                DLT: {settings.dltRegistrationStatus}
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

              <FormField label="Registered Telemarketer ID (TM-ID)">
                <Input
                  type="text"
                  value={settings.dltTelemarketerId || ''}
                  onChange={(e) => setSettings({ ...settings, dltTelemarketerId: e.target.value })}
                  placeholder="e.g. 17021588877766"
                  className="font-mono"
                />
              </FormField>

              <FormField label="Registered Header / CLI (6-Char)">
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
                <CardTitle className="text-sm">Consumer Transparency Safeguards</CardTitle>
                <CardDescription>
                  Mandatory AI disclosure greeting and call recording notices.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-[#71717A]" />
                    <span className="text-xs font-semibold text-[#18181B]">
                      Mandatory AI Assistant Disclosure (Active &amp; Immutable)
                    </span>
                  </div>
                  <Badge variant="neutral">Locked Safeguard</Badge>
                </div>
                <Textarea
                  rows={2}
                  value={settings.aiDisclosureText}
                  onChange={(e) => setSettings({ ...settings, aiDisclosureText: e.target.value })}
                />
                <p className="text-[11px] text-[#71717A]">
                  In accordance with Indian consumer transparency directives, your AI agent will
                  always state this disclosure upon answering.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#18181B]">
                    Pre-Call Recording Notice &amp; Announcement
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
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
                    <div className="w-9 h-5 bg-[#D4D4D8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#E4E4E7] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#EA580C]" />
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
                <CardTitle className="text-sm">Statutory Time Windows &amp; Non-Working Days</CardTitle>
                <CardDescription>TRAI TCCCPR Regulation 12 calling hour limits.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-[#18181B] block">
                    TRAI Calling Hours Guardrail
                  </span>
                  <span className="text-[#71717A] text-[11px]">
                    Strictly enforced (09:00 - 21:00 IST for Service, 10:00 - 19:00 IST for
                    Promotional)
                  </span>
                </div>
                <Badge variant="success">Active</Badge>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-[#18181B] block">
                    Sunday Commercial Calling
                  </span>
                  <span className="text-[#71717A] text-[11px]">
                    Prohibit promotional outreach on Sundays
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={!settings.sundayCallingEnabled}
                    onChange={(e) =>
                      setSettings({ ...settings, sundayCallingEnabled: !e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-[#D4D4D8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#E4E4E7] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#EA580C]" />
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
              Save Compliance Settings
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
                placeholder="Search suppressed number..."
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowAddSuppressionModal(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Number to DND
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
                title="No suppressed numbers found"
                description="Numbers added to DND or opted-out contacts will appear here."
              />
            }
          />
        </div>
      )}

      {/* TAB 3: Consent Records */}
      {activeTab === 'CONSENT' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#71717A]">
              Affirmative consent artifacts stored with timestamps and verifiable proof reference.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddConsentModal(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Log Consent Artifact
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
                title="No consent artifacts logged"
                description="Log verifiable recipient consent proof for promotional and service calls."
              />
            }
          />
        </div>
      )}

      {/* TAB 4: DPDP Act 2023 Right to Erasure */}
      {activeTab === 'DPDP' && (
        <div className="space-y-5">
          <Card padding="md" className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>
            <div className="text-xs space-y-1">
              <h4 className="font-semibold text-[#18181B]">
                Digital Personal Data Protection Act (DPDP Act, 2023) Workflows
              </h4>
              <p className="text-[#71717A] leading-relaxed">
                Under the Right to Erasure, customers may request deletion of their personal
                identification data. Approving a request immediately purges prospect names,
                conversation notes, and emails from India Calling records, while preserving
                anonymized carrier CDR timestamps and billable call seconds required under mandatory
                DoT/TRAI licensing rules.
              </p>
            </div>
          </Card>

          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-[#18181B]">Registered Erasure Requests</h3>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddDeletionModal(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Register Deletion Request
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
                title="No DPDP erasure requests recorded"
                description="Customer data deletion requests submitted under Section 12 will appear here."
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
        title="Add Number to Suppression / DND List"
      >
        <form onSubmit={handleAddSuppression} className="space-y-4">
          <FormField label="Phone Number" required>
            <Input
              type="text"
              required
              value={newSuppression.phone}
              onChange={(e) => setNewSuppression({ ...newSuppression, phone: e.target.value })}
              placeholder="+91 98765 43210"
            />
          </FormField>
          <FormField label="Opt-Out Reason">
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
          <FormField label="Internal Notes">
            <Input
              type="text"
              value={newSuppression.notes}
              onChange={(e) => setNewSuppression({ ...newSuppression, notes: e.target.value })}
              placeholder="e.g. Opted out during call turn 3"
            />
          </FormField>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4E4E7]">
            <Button variant="outline" size="sm" onClick={() => setShowAddSuppressionModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Add to DND
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Log Consent */}
      <Modal
        open={showAddConsentModal}
        onClose={() => setShowAddConsentModal(false)}
        size="sm"
        title="Record Auditable Consent Artifact"
      >
        <form onSubmit={handleAddConsent} className="space-y-4">
          <FormField label="Phone Number" required>
            <Input
              type="text"
              required
              value={newConsent.phone}
              onChange={(e) => setNewConsent({ ...newConsent, phone: e.target.value })}
              placeholder="+91 98765 43210"
            />
          </FormField>
          <FormField label="Consent Source">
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
          <FormField label="Proof Reference / Timestamp Reference">
            <Input
              type="text"
              value={newConsent.proofReference}
              onChange={(e) => setNewConsent({ ...newConsent, proofReference: e.target.value })}
              placeholder="e.g. Lead ID, IP Address or Form Submission ID"
            />
          </FormField>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4E4E7]">
            <Button variant="outline" size="sm" onClick={() => setShowAddConsentModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Save Consent
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add DPDP Erasure Request */}
      <Modal
        open={showAddDeletionModal}
        onClose={() => setShowAddDeletionModal(false)}
        size="sm"
        title="Register DPDP Data Deletion Request"
      >
        <form onSubmit={handleAddDeletion} className="space-y-4">
          <FormField label="Customer Phone Number" required>
            <Input
              type="text"
              required
              value={newDeletion.customerPhone}
              onChange={(e) => setNewDeletion({ ...newDeletion, customerPhone: e.target.value })}
              placeholder="+91 98765 43210"
            />
          </FormField>
          <FormField label="Customer Email (Optional)">
            <Input
              type="email"
              value={newDeletion.customerEmail}
              onChange={(e) => setNewDeletion({ ...newDeletion, customerEmail: e.target.value })}
              placeholder="customer@example.com"
            />
          </FormField>
          <FormField label="Request Reason" required>
            <Textarea
              required
              rows={2}
              value={newDeletion.reason}
              onChange={(e) => setNewDeletion({ ...newDeletion, reason: e.target.value })}
              placeholder="Customer exercised Right to Erasure under Section 12 of DPDP Act 2023"
            />
          </FormField>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E4E4E7]">
            <Button variant="outline" size="sm" onClick={() => setShowAddDeletionModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Register Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
