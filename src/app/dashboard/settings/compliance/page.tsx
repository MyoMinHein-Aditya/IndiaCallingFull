'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Lock,
  Clock,
  Phone,
  FileText,
  UserX,
  Trash2,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Search,
  Plus,
  RefreshCw,
  Scale,
  Calendar,
  Building,
  Info,
  ExternalLink,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/components/auth/AuthProvider';

export default function ComplianceSettingsPage() {
  const { user, organization, membership, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'TELECOM' | 'SUPPRESSION' | 'CONSENT' | 'DPDP'>('TELECOM');
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');

  // Settings State
  const [settings, setSettings] = useState<any>({
    dltEntityId: '',
    dltTelemarketerId: '',
    dltHeaderId: '',
    dltRegistrationStatus: 'PENDING',
    aiDisclosureEnabled: true,
    aiDisclosureText: 'Namaste, this is an automated AI calling assistant from {{organization_name}}.',
    callRecordingNoticeEnabled: true,
    callRecordingNoticeText: 'This call is recorded for quality, service training, and regulatory compliance purposes.',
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
  const [checkCategory, setCheckCategory] = useState<'PROMOTIONAL' | 'SERVICE_IMPLICIT' | 'SERVICE_EXPLICIT' | 'TRANSACTIONAL'>('SERVICE_IMPLICIT');
  const [checking, setChecking] = useState(false);
  const [eligibilityResult, setEligibilityResult] = useState<any>(null);

  // Suppression State
  const [suppressionList, setSuppressionList] = useState<any[]>([]);
  const [suppressionSearch, setSuppressionSearch] = useState('');
  const [showAddSuppressionModal, setShowAddSuppressionModal] = useState(false);
  const [newSuppression, setNewSuppression] = useState({
    phone: '',
    reason: 'CUSTOMER_OPT_OUT',
    notes: '',
  });

  // Consent Records State
  const [consentRecords, setConsentRecords] = useState<any[]>([]);
  const [showAddConsentModal, setShowAddConsentModal] = useState(false);
  const [newConsent, setNewConsent] = useState({
    phone: '',
    consentStatus: 'CONSENT_GRANTED',
    consentSource: 'WEB_FORM',
    consentScope: 'SERVICE_AND_PROMOTIONAL',
    proofReference: '',
  });

  // Deletion Requests State
  const [deletionRequests, setDeletionRequests] = useState<any[]>([]);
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
    } catch (err: any) {
      toast.error(err.message || 'Error saving compliance settings');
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
    } catch (err: any) {
      toast.error(err.message || 'Error running eligibility check');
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

      // Refresh list
      const refetch = await fetch('/api/compliance/suppression');
      if (refetch.ok) {
        const d = await refetch.json();
        setSuppressionList(d.items || []);
      }
    } catch (err: any) {
      toast.error(err.message || 'Error adding suppression contact');
    }
  };

  const handleRemoveSuppression = async (phone: string) => {
    if (!confirm('Remove this number from the suppression list?')) return;
    try {
      const res = await fetch(`/api/compliance/suppression?phone=${encodeURIComponent(phone)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to remove from suppression');

      toast.success('Number removed from suppression list');
      setSuppressionList((prev) => prev.filter((i) => i.phone !== phone));
    } catch (err: any) {
      toast.error(err.message || 'Error removing contact');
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

      // Refresh list
      const refetch = await fetch('/api/compliance/consent');
      if (refetch.ok) {
        const d = await refetch.json();
        setConsentRecords(d.records || []);
      }
    } catch (err: any) {
      toast.error(err.message || 'Error recording consent');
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
    } catch (err: any) {
      toast.error(err.message || 'Error submitting request');
    }
  };

  const handleProcessDeletion = async (requestId: string, action: 'APPROVE_PURGE' | 'REJECT') => {
    const promptMsg =
      action === 'APPROVE_PURGE'
        ? 'Approve and purge prospect personal information under DPDP Act 2023? Statutory CDR duration will remain anonymized.'
        : 'Reject this data deletion request?';
    if (!confirm(promptMsg)) return;

    try {
      const res = await fetch('/api/compliance/deletion', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to process request');

      toast.success(action === 'APPROVE_PURGE' ? 'Personal data purged under DPDP rules' : 'Request rejected');
      const refetch = await fetch('/api/compliance/deletion');
      if (refetch.ok) {
        const d = await refetch.json();
        setDeletionRequests(d.requests || []);
      }
    } catch (err: any) {
      toast.error(err.message || 'Error processing deletion');
    }
  };

  if (authLoading || !user || !organization || !membership || loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#FAF7F2] overflow-hidden">
      <Sidebar
        user={user}
        organization={organization}
        role={membership.role}
        permissions={membership.permissions}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          organization={organization}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
        />

        <main className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full space-y-6 pb-12">
          {/* Header Title & Overview */}
          <div className="border-b border-[#EBE6DC] pb-5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#FFF2E5] border border-[#FFD8BF] text-[#FF6A00]">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-stone-900 tracking-tight">
                  Legal & Telecom Regulatory Compliance
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  TRAI / TCCCPR 2018 regulatory safeguards, DLT headers, AI transparency disclosures, and DPDP Act 2023 controls.
                </p>
              </div>
            </div>

            {/* Mandatory Regulatory Disclaimer Banner */}
            <div className="mt-4 p-3.5 rounded-2xl bg-[#FFF9EB] border border-[#FDE68A] flex items-start gap-3">
              <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              <div className="text-xs text-[#92400E] leading-relaxed">
                <span className="font-semibold">Regulatory Notice & Professional Legal Disclaimer:</span>{' '}
                India Calling automated compliance tools provide operational guardrails under the Telecom Commercial Communications Customer Preference Regulations (TCCCPR, 2018) and the Digital Personal Data Protection Act (DPDP Act, 2023). 
                Passing software validation checks does not constitute legal certification or professional counsel. Organizations are legally responsible for registering Principal Entity IDs on carrier DLT portals and obtaining consent.
              </div>
            </div>
          </div>

          {/* Interactive Calling Eligibility Simulator Card */}
          <div className="bg-white rounded-2xl border border-[#EBE6DC] shadow-sm p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#EBE6DC]">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-semibold text-stone-900">
                  Pre-Call Regulatory Eligibility Simulator
                </h3>
              </div>
              <span className="text-[11px] text-stone-400">Asia/Kolkata (IST) Engine</span>
            </div>

            <form onSubmit={handleCheckEligibility} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Recipient Indian Phone Number
                </label>
                <input
                  type="text"
                  value={checkPhone}
                  onChange={(e) => setCheckPhone(e.target.value)}
                  placeholder="+91 98765 43210 or 10-digit mobile"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EBE6DC] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-[#FF6A00]"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Calling Category
                </label>
                <select
                  value={checkCategory}
                  onChange={(e: any) => setCheckCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EBE6DC] bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  <option value="PROMOTIONAL">Promotional (10:00 - 19:00 IST, Opt-In Required)</option>
                  <option value="SERVICE_IMPLICIT">Service Implicit (08:00 - 21:00 IST)</option>
                  <option value="SERVICE_EXPLICIT">Service Explicit (09:00 - 20:00 IST)</option>
                  <option value="TRANSACTIONAL">Transactional (24x7 Critical / OTP)</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={checking}
                  className="w-full px-4 py-2 rounded-xl bg-stone-900 text-white font-medium text-xs hover:bg-stone-800 transition-all flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                >
                  {checking ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  <span>Verify Eligibility</span>
                </button>
              </div>
            </form>

            {/* Results breakdown panel */}
            {eligibilityResult && (
              <div className="mt-4 p-4 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {eligibilityResult.isEligible ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E8F8EE] text-[#008A3E] border border-[#B3E8C4]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        ELIGIBLE FOR OUTBOUND DISPATCH
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEECEB] text-[#B91C1C] border border-[#FCA5A5]">
                        <XCircle className="w-3.5 h-3.5" />
                        BLOCKED: {eligibilityResult.status}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-stone-700">
                    Current Time: {eligibilityResult.details.currentIstTime}
                  </span>
                </div>

                <p className="text-xs text-stone-700 mt-2 font-medium">
                  {eligibilityResult.reason}
                </p>

                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-3 border-t border-[#EBE6DC]">
                  <div>
                    <span className="text-stone-400 block">Category Window:</span>
                    <span className="font-semibold text-stone-800">{eligibilityResult.details.permittedTimeWindow}</span>
                  </div>
                  <div>
                    <span className="text-stone-400 block">DND Suppression:</span>
                    <span className={`font-semibold ${eligibilityResult.details.dndSuppressed ? 'text-red-600' : 'text-emerald-700'}`}>
                      {eligibilityResult.details.dndSuppressed ? 'SUPPRESSED (DND)' : 'NOT SUPPRESSED'}
                    </span>
                  </div>
                  <div>
                    <span className="text-stone-400 block">Consent Status:</span>
                    <span className="font-semibold text-stone-800">{eligibilityResult.details.consentStatus}</span>
                  </div>
                  <div>
                    <span className="text-stone-400 block">DLT Entity Status:</span>
                    <span className="font-semibold text-stone-800">{eligibilityResult.details.dltStatus}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-[#EBE6DC]">
            <button
              onClick={() => setActiveTab('TELECOM')}
              className={`px-4 py-2.5 text-xs font-semibold transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
                activeTab === 'TELECOM'
                  ? 'border-[#FF6A00] text-[#FF6A00]'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Telecom & DLT Rules</span>
            </button>
            <button
              onClick={() => setActiveTab('SUPPRESSION')}
              className={`px-4 py-2.5 text-xs font-semibold transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
                activeTab === 'SUPPRESSION'
                  ? 'border-[#FF6A00] text-[#FF6A00]'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              <UserX className="w-3.5 h-3.5" />
              <span>Suppression & DND ({suppressionList.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('CONSENT')}
              className={`px-4 py-2.5 text-xs font-semibold transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
                activeTab === 'CONSENT'
                  ? 'border-[#FF6A00] text-[#FF6A00]'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Consent Artifacts ({consentRecords.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('DPDP')}
              className={`px-4 py-2.5 text-xs font-semibold transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
                activeTab === 'DPDP'
                  ? 'border-[#FF6A00] text-[#FF6A00]'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>DPDP Right to Erasure ({deletionRequests.length})</span>
            </button>
          </div>

          {/* TAB 1: Telecom & DLT Settings */}
          {activeTab === 'TELECOM' && (
            <form onSubmit={handleSaveSettings} className="space-y-6">
              {/* DLT Registration Card */}
              <div className="bg-white rounded-2xl border border-[#EBE6DC] shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#EBE6DC]">
                  <div>
                    <h3 className="text-sm font-semibold text-stone-900">DLT Carrier Registration</h3>
                    <p className="text-xs text-stone-500">TRAI mandate: Principal Entity ID and Telemarketer Header configuration.</p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                    settings.dltRegistrationStatus === 'REGISTERED'
                      ? 'bg-[#E8F8EE] text-[#008A3E] border-[#B3E8C4]'
                      : 'bg-[#FFF9EB] text-[#B45309] border-[#FDE68A]'
                  }`}>
                    DLT: {settings.dltRegistrationStatus}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Principal Entity ID (PE-ID)
                    </label>
                    <input
                      type="text"
                      value={settings.dltEntityId || ''}
                      onChange={(e) => setSettings({ ...settings, dltEntityId: e.target.value })}
                      placeholder="e.g. 17011599988877"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#EBE6DC] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Registered Telemarketer ID (TM-ID)
                    </label>
                    <input
                      type="text"
                      value={settings.dltTelemarketerId || ''}
                      onChange={(e) => setSettings({ ...settings, dltTelemarketerId: e.target.value })}
                      placeholder="e.g. 17021588877766"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#EBE6DC] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Registered Header / CLI (6-Char)
                    </label>
                    <input
                      type="text"
                      maxLength={11}
                      value={settings.dltHeaderId || ''}
                      onChange={(e) => setSettings({ ...settings, dltHeaderId: e.target.value.toUpperCase() })}
                      placeholder="e.g. INDCAL or 140XXX"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#EBE6DC] focus:outline-none focus:ring-2 focus:ring-orange-500/20 uppercase"
                    />
                  </div>
                </div>
              </div>

              {/* Mandatory AI Disclosure & Call Recording Notices Card */}
              <div className="bg-white rounded-2xl border border-[#EBE6DC] shadow-sm p-5 space-y-4">
                <div className="pb-3 border-b border-[#EBE6DC]">
                  <h3 className="text-sm font-semibold text-stone-900">Consumer Transparency Safeguards</h3>
                  <p className="text-xs text-stone-500">Mandatory AI disclosure greeting and call recording notices.</p>
                </div>

                <div className="space-y-4">
                  {/* AI Disclosure */}
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC]">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-stone-400" />
                        <span className="text-xs font-semibold text-stone-900">
                          Mandatory AI Assistant Disclosure (Active & Immutable)
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-stone-200 text-stone-700">
                        Locked Safeguard
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      value={settings.aiDisclosureText}
                      onChange={(e) => setSettings({ ...settings, aiDisclosureText: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#EBE6DC] bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                    <p className="text-[11px] text-stone-500 mt-1">
                      In accordance with Indian consumer transparency directives, your AI agent will always state this disclosure upon answering.
                    </p>
                  </div>

                  {/* Recording Notice */}
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-stone-900">
                        Pre-Call Recording Notice & Announcement
                      </span>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.callRecordingNoticeEnabled}
                          onChange={(e) => setSettings({ ...settings, callRecordingNoticeEnabled: e.target.checked })}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#FF6A00]"></div>
                      </label>
                    </div>
                    <textarea
                      rows={2}
                      value={settings.callRecordingNoticeText}
                      onChange={(e) => setSettings({ ...settings, callRecordingNoticeText: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#EBE6DC] bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                </div>
              </div>

              {/* Calling Windows & Holidays Card */}
              <div className="bg-white rounded-2xl border border-[#EBE6DC] shadow-sm p-5 space-y-4">
                <div className="pb-3 border-b border-[#EBE6DC]">
                  <h3 className="text-sm font-semibold text-stone-900">Statutory Time Windows & Non-Working Days</h3>
                  <p className="text-xs text-stone-500">TRAI TCCCPR Regulation 12 calling hour limits.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-stone-800 block">TRAI Calling Hours Guardrail</span>
                      <span className="text-stone-500 text-[11px]">Strictly enforced (09:00 - 21:00 IST for Service, 10:00 - 19:00 IST for Promotional)</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                      Active
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-stone-800 block">Sunday Commercial Calling</span>
                      <span className="text-stone-500 text-[11px]">Prohibit promotional outreach on Sundays</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!settings.sundayCallingEnabled}
                        onChange={(e) => setSettings({ ...settings, sundayCallingEnabled: !e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#FF6A00]"></div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-2.5 rounded-xl bg-stone-900 text-white font-medium text-xs hover:bg-stone-800 transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                >
                  {savingSettings ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  <span>Save Compliance Settings</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: Suppression & DND List */}
          {activeTab === 'SUPPRESSION' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={suppressionSearch}
                    onChange={(e) => setSuppressionSearch(e.target.value)}
                    placeholder="Search suppressed number..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-[#EBE6DC] bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
                <button
                  onClick={() => setShowAddSuppressionModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#FF6A00] text-white font-medium text-xs hover:bg-[#EA580C] transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Number to DND</span>
                </button>
              </div>

              {/* Suppression Table */}
              <div className="bg-white rounded-2xl border border-[#EBE6DC] shadow-sm overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#EBE6DC] text-stone-500">
                    <tr>
                      <th className="p-3.5 font-semibold">Phone Number</th>
                      <th className="p-3.5 font-semibold">Suppression Reason</th>
                      <th className="p-3.5 font-semibold">Source</th>
                      <th className="p-3.5 font-semibold">Added On</th>
                      <th className="p-3.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5EFE6]">
                    {suppressionList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-stone-400">
                          No suppressed numbers found.
                        </td>
                      </tr>
                    ) : (
                      suppressionList.map((item) => (
                        <tr key={item.id} className="hover:bg-[#FAF7F2]/50 transition-colors">
                          <td className="p-3.5 font-medium text-stone-900">{item.maskedPhone || item.phone}</td>
                          <td className="p-3.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                              {item.reason}
                            </span>
                          </td>
                          <td className="p-3.5 text-stone-600">{item.source}</td>
                          <td className="p-3.5 text-stone-500">{new Date(item.created_at).toLocaleDateString()}</td>
                          <td className="p-3.5 text-right">
                            <button
                              onClick={() => handleRemoveSuppression(item.phone)}
                              className="text-stone-400 hover:text-rose-600 text-[11px] font-medium transition-colors"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: Consent Records */}
          {activeTab === 'CONSENT' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-stone-500">
                  Affirmative consent artifacts stored with timestamps and verifiable proof reference.
                </p>
                <button
                  onClick={() => setShowAddConsentModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-stone-900 text-white font-medium text-xs hover:bg-stone-800 transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Consent Artifact</span>
                </button>
              </div>

              {/* Consent Table */}
              <div className="bg-white rounded-2xl border border-[#EBE6DC] shadow-sm overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#EBE6DC] text-stone-500">
                    <tr>
                      <th className="p-3.5 font-semibold">Phone Number</th>
                      <th className="p-3.5 font-semibold">Status</th>
                      <th className="p-3.5 font-semibold">Source</th>
                      <th className="p-3.5 font-semibold">Scope</th>
                      <th className="p-3.5 font-semibold">Proof Reference</th>
                      <th className="p-3.5 font-semibold">Recorded At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5EFE6]">
                    {consentRecords.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-stone-400">
                          No consent artifacts logged.
                        </td>
                      </tr>
                    ) : (
                      consentRecords.map((c) => (
                        <tr key={c.id} className="hover:bg-[#FAF7F2]/50 transition-colors">
                          <td className="p-3.5 font-medium text-stone-900">{c.maskedPhone || c.phone}</td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              c.consent_status === 'CONSENT_GRANTED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-stone-100 text-stone-600 border-stone-200'
                            }`}>
                              {c.consent_status}
                            </span>
                          </td>
                          <td className="p-3.5 text-stone-700">{c.consent_source}</td>
                          <td className="p-3.5 text-stone-600">{c.consent_scope}</td>
                          <td className="p-3.5 text-stone-500 font-mono text-[10px]">{c.proof_reference || 'DIRECT_CONFIRMATION'}</td>
                          <td className="p-3.5 text-stone-500">{new Date(c.recorded_at).toLocaleString()}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: DPDP Act 2023 Right to Erasure */}
          {activeTab === 'DPDP' && (
            <div className="space-y-6">
              {/* DPDP Header info card */}
              <div className="p-4 rounded-2xl bg-white border border-[#EBE6DC] shadow-sm flex items-start gap-3">
                <Trash2 className="w-5 h-5 text-[#FF6A00] shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <h4 className="font-semibold text-stone-900">Digital Personal Data Protection Act (DPDP Act, 2023) Workflows</h4>
                  <p className="text-stone-600 leading-relaxed">
                    Under the Right to Erasure, customers may request deletion of their personal identification data. 
                    Approving a request immediately purges prospect names, conversation notes, and emails from India Calling records, 
                    while preserving anonymized carrier CDR timestamps and billable call seconds required under mandatory DoT/TRAI licensing rules.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-stone-900">Registered Erasure Requests</h3>
                <button
                  onClick={() => setShowAddDeletionModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-stone-900 text-white font-medium text-xs hover:bg-stone-800 transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Register Deletion Request</span>
                </button>
              </div>

              {/* Deletion Requests Table */}
              <div className="bg-white rounded-2xl border border-[#EBE6DC] shadow-sm overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] border-b border-[#EBE6DC] text-stone-500">
                    <tr>
                      <th className="p-3.5 font-semibold">Phone / Customer</th>
                      <th className="p-3.5 font-semibold">Status</th>
                      <th className="p-3.5 font-semibold">Reason</th>
                      <th className="p-3.5 font-semibold">Statutory Retention Notes</th>
                      <th className="p-3.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5EFE6]">
                    {deletionRequests.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-stone-400">
                          No DPDP erasure requests recorded.
                        </td>
                      </tr>
                    ) : (
                      deletionRequests.map((req) => (
                        <tr key={req.id} className="hover:bg-[#FAF7F2]/50 transition-colors">
                          <td className="p-3.5 font-medium text-stone-900">
                            <div>{req.maskedPhone || req.customer_phone}</div>
                            {req.customer_email && (
                              <div className="text-[10px] text-stone-400">{req.customer_email}</div>
                            )}
                          </td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              req.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : req.status === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                              {req.status}
                            </span>
                          </td>
                          <td className="p-3.5 text-stone-600 max-w-xs truncate">{req.reason}</td>
                          <td className="p-3.5 text-[11px] text-stone-500 max-w-xs">
                            {req.statutory_retention_notes || (req.status === 'PENDING' ? 'Pending compliance review' : '-')}
                          </td>
                          <td className="p-3.5 text-right space-x-2">
                            {req.status === 'PENDING' && (
                              <>
                                <button
                                  onClick={() => handleProcessDeletion(req.id, 'APPROVE_PURGE')}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-medium text-[11px] hover:bg-rose-700 transition-colors"
                                >
                                  Purge PII
                                </button>
                                <button
                                  onClick={() => handleProcessDeletion(req.id, 'REJECT')}
                                  className="px-2.5 py-1 rounded-lg bg-stone-200 text-stone-700 font-medium text-[11px] hover:bg-stone-300 transition-colors"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal: Add Suppression */}
      {showAddSuppressionModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-[#EBE6DC] shadow-xl space-y-4">
            <h3 className="text-sm font-semibold text-stone-900">Add Number to Suppression / DND List</h3>
            <form onSubmit={handleAddSuppression} className="space-y-3 text-xs">
              <div>
                <label className="block text-stone-700 font-medium mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  value={newSuppression.phone}
                  onChange={(e) => setNewSuppression({ ...newSuppression, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC]"
                />
              </div>
              <div>
                <label className="block text-stone-700 font-medium mb-1">Opt-Out Reason</label>
                <select
                  value={newSuppression.reason}
                  onChange={(e) => setNewSuppression({ ...newSuppression, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC]"
                >
                  <option value="CUSTOMER_OPT_OUT">Customer Verbal / Explicit Opt-Out</option>
                  <option value="TRAI_DND_REGISTRY">TRAI National DND Registry</option>
                  <option value="VOICE_KEYPRESS_STOP">Voice DTMF Keypress (9 to Stop)</option>
                  <option value="LEGAL_REQUEST">Legal / Notice Request</option>
                  <option value="ADMIN_ACTION">Administrative Action</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-700 font-medium mb-1">Internal Notes</label>
                <input
                  type="text"
                  value={newSuppression.notes}
                  onChange={(e) => setNewSuppression({ ...newSuppression, notes: e.target.value })}
                  placeholder="e.g. Opted out during call turn 3"
                  className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddSuppressionModal(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#EBE6DC] text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800"
                >
                  Add to DND
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Log Consent */}
      {showAddConsentModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-[#EBE6DC] shadow-xl space-y-4">
            <h3 className="text-sm font-semibold text-stone-900">Record Auditable Consent Artifact</h3>
            <form onSubmit={handleAddConsent} className="space-y-3 text-xs">
              <div>
                <label className="block text-stone-700 font-medium mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  value={newConsent.phone}
                  onChange={(e) => setNewConsent({ ...newConsent, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC]"
                />
              </div>
              <div>
                <label className="block text-stone-700 font-medium mb-1">Consent Source</label>
                <select
                  value={newConsent.consentSource}
                  onChange={(e) => setNewConsent({ ...newConsent, consentSource: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC]"
                >
                  <option value="WEB_FORM">Web Form / Website Opt-In Checkbox</option>
                  <option value="IN_BOUND_CALL">Inbound Call Customer Request</option>
                  <option value="CSV_IMPORT">CSV Explicit Consent Upload</option>
                  <option value="DIGITAL_CONTRACT">Digital Contract / Agreement</option>
                  <option value="PAPER_FORM">Paper Form / Event Registration</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-700 font-medium mb-1">Proof Reference / Timestamp Reference</label>
                <input
                  type="text"
                  value={newConsent.proofReference}
                  onChange={(e) => setNewConsent({ ...newConsent, proofReference: e.target.value })}
                  placeholder="e.g. Lead ID, IP Address or Form Submission ID"
                  className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddConsentModal(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#EBE6DC] text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800"
                >
                  Save Consent
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add DPDP Erasure Request */}
      {showAddDeletionModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-[#EBE6DC] shadow-xl space-y-4">
            <h3 className="text-sm font-semibold text-stone-900">Register DPDP Data Deletion Request</h3>
            <form onSubmit={handleAddDeletion} className="space-y-3 text-xs">
              <div>
                <label className="block text-stone-700 font-medium mb-1">Customer Phone Number</label>
                <input
                  type="text"
                  required
                  value={newDeletion.customerPhone}
                  onChange={(e) => setNewDeletion({ ...newDeletion, customerPhone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC]"
                />
              </div>
              <div>
                <label className="block text-stone-700 font-medium mb-1">Customer Email (Optional)</label>
                <input
                  type="email"
                  value={newDeletion.customerEmail}
                  onChange={(e) => setNewDeletion({ ...newDeletion, customerEmail: e.target.value })}
                  placeholder="customer@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC]"
                />
              </div>
              <div>
                <label className="block text-stone-700 font-medium mb-1">Request Reason</label>
                <textarea
                  required
                  rows={2}
                  value={newDeletion.reason}
                  onChange={(e) => setNewDeletion({ ...newDeletion, reason: e.target.value })}
                  placeholder="Customer exercised Right to Erasure under Section 12 of DPDP Act 2023"
                  className="w-full px-3 py-2 rounded-xl border border-[#EBE6DC]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddDeletionModal(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#EBE6DC] text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-stone-900 text-white font-medium hover:bg-stone-800"
                >
                  Register Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
