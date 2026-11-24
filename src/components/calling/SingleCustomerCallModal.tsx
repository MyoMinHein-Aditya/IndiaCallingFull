'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  PhoneCall,
  User,
  Building,
  MapPin,
  FileText,
  Bot,
  Globe,
  RotateCw,
  X,
  AlertTriangle,
  BookmarkCheck,
  Briefcase,
  CheckCircle2,
} from 'lucide-react';
import { toast } from '@/components/ui/Toast';

interface AgentOption {
  id: string;
  name: string;
  is_subagent?: boolean;
  agent_role?: string;
  primary_language?: string;
}

interface SingleCustomerCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultPhone?: string;
  defaultName?: string;
}

export function SingleCustomerCallModal({
  isOpen,
  onClose,
  onSuccess,
  defaultPhone = '',
  defaultName = '',
}: SingleCustomerCallModalProps) {
  const [mounted, setMounted] = useState(false);

  // Form states
  const [customerName, setCustomerName] = useState(defaultName);
  const [phoneNumber, setPhoneNumber] = useState(defaultPhone);
  const [agentId, setAgentId] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [projectName, setProjectName] = useState('');
  const [requirement, setRequirement] = useState('');
  const [notes, setNotes] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('Hinglish');

  // Agents list
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [loadingAgents, setLoadingAgents] = useState(false);

  // Submission states
  const [savingOnly, setSavingOnly] = useState(false);
  const [dispatchingCall, setDispatchingCall] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // SSR check
  useEffect(() => {
    setMounted(true);
  }, []);

  // Fetch agents on open
  useEffect(() => {
    if (isOpen) {
      setCustomerName(defaultName);
      setPhoneNumber(defaultPhone);
      setErrorBanner(null);

      const fetchAgents = async () => {
        try {
          setLoadingAgents(true);
          const res = await fetch('/api/agents');
          if (res.ok) {
            const data = await res.json();
            const agentList = data.agents || [];
            setAgents(agentList);
            if (agentList.length > 0 && !agentId) {
              setAgentId(agentList[0].id);
            }
          }
        } catch {
          // Fallback silently
        } finally {
          setLoadingAgents(false);
        }
      };

      fetchAgents();
    }
  }, [isOpen, defaultName, defaultPhone]);

  // Lock body scroll and Escape key handler
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) return null;

  const validateInputs = () => {
    if (!customerName.trim()) {
      setErrorBanner('Customer Name is required');
      return false;
    }
    const cleanPhone = phoneNumber.replace(/[^0-9+]/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      setErrorBanner('A valid phone number (10-digit or +91 format) is required');
      return false;
    }
    if (!agentId) {
      setErrorBanner('Please select an assigned AI Agent');
      return false;
    }
    setErrorBanner(null);
    return true;
  };

  const handleSaveContactOnly = async () => {
    if (!validateInputs()) return;

    try {
      setSavingOnly(true);
      setErrorBanner(null);

      const res = await fetch('/api/calls/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId,
          recipientPhone: phoneNumber,
          customerName: customerName.trim(),
          leadName: customerName.trim(),
          company: company.trim() || undefined,
          location: location.trim() || undefined,
          projectName: projectName.trim() || undefined,
          requirement: requirement.trim() || undefined,
          notes: notes.trim() || undefined,
          preferredLanguage: preferredLanguage || undefined,
          callType: 'DIRECT',
          saveOnly: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.reason || data.error || 'Failed to save customer contact');
      }

      toast.success('Customer contact saved to Leads pipeline successfully');
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorBanner(err.message || 'Error saving contact');
      toast.error(err.message || 'Error saving contact');
    } finally {
      setSavingOnly(false);
    }
  };

  const handleCallNow = async () => {
    if (!validateInputs()) return;

    try {
      setDispatchingCall(true);
      setErrorBanner(null);

      const res = await fetch('/api/calls/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId,
          recipientPhone: phoneNumber,
          customerName: customerName.trim(),
          leadName: customerName.trim(),
          company: company.trim() || undefined,
          location: location.trim() || undefined,
          projectName: projectName.trim() || undefined,
          requirement: requirement.trim() || undefined,
          notes: notes.trim() || undefined,
          preferredLanguage: preferredLanguage || undefined,
          callType: 'DIRECT',
          saveOnly: false,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.reason || data.error || 'Failed to dispatch call');
      }

      toast.success(`Call dispatched to ${customerName} (${data.executionId ? data.executionId.slice(0, 8) : 'initiated'})`);
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorBanner(err.message || 'Error dispatching call');
      toast.error(err.message || 'Error dispatching call');
    } finally {
      setDispatchingCall(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 top-0 right-0 bottom-0 left-0 z-[9999] bg-black/50 flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !savingOnly && !dispatchingCall) {
          onClose();
        }
      }}
    >
      <div
        className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 relative z-10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-100 border border-orange-200 flex items-center justify-center text-[#FF6A00]">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#121214]">Single Customer Call</h3>
              <p className="text-[11px] text-[#71717A]">
                Dispatch a direct outbound AI agent call or save to Leads pipeline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={savingOnly || dispatchingCall}
            className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500 transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {errorBanner && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-semibold">Unable to Proceed</div>
                <div className="text-[11px] text-rose-700 mt-0.5">{errorBanner}</div>
              </div>
            </div>
          )}

          {/* Section: Required Contact Information */}
          <div className="space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#FF6A00]" />
              <span>Contact Details (Required)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#121214] mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amit Sharma"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#A1A1AA] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#121214] mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] font-mono placeholder-[#A1A1AA] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#121214] mb-1">
                Assigned AI Agent *
              </label>
              <select
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                disabled={loadingAgents}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
              >
                {agents.length === 0 ? (
                  <option value="">No agents available</option>
                ) : (
                  agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} {a.is_subagent ? `(Sub-Agent: ${a.agent_role || 'Assistant'})` : '(Main)'}
                    </option>
                  ))
                )}
              </select>
              <span className="text-[10px] text-[#71717A] mt-1 block">
                The AI voice persona that will execute the call and interview the customer.
              </span>
            </div>
          </div>

          {/* Section: Optional Details */}
          <div className="pt-2 border-t border-[#E5E7EB] space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[#71717A]" />
              <span>Customer Context &amp; Preferences (Optional)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[#121214] font-medium mb-1">Company / Organization</label>
                <input
                  type="text"
                  placeholder="e.g. Apex Enterprises"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#A1A1AA]"
                />
              </div>
              <div>
                <label className="block text-[#121214] font-medium mb-1">Location / City</label>
                <input
                  type="text"
                  placeholder="e.g. Indore, MP"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#A1A1AA]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[#121214] font-medium mb-1">Project / Product Interest</label>
                <input
                  type="text"
                  placeholder="e.g. Alaska City Phase 2"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#A1A1AA]"
                />
              </div>
              <div>
                <label className="block text-[#121214] font-medium mb-1">Preferred Language</label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[#121214]"
                >
                  <option value="Hinglish">Hinglish (Hindi + English)</option>
                  <option value="Hindi">Hindi</option>
                  <option value="English">English</option>
                  <option value="Marathi">Marathi</option>
                  <option value="Gujarati">Gujarati</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[#121214] font-medium mb-1">Customer Requirement</label>
              <input
                type="text"
                placeholder="e.g. Looking for 1500 sq ft residential plot with 40-50L budget"
                value={requirement}
                onChange={(e) => setRequirement(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#A1A1AA]"
              />
            </div>

            <div>
              <label className="block text-[#121214] font-medium mb-1">Internal Notes</label>
              <textarea
                rows={2}
                placeholder="e.g. Met at property expo. Wants callback after 5 PM."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#A1A1AA]"
              />
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="p-4 bg-[#F4F5F7] border-t border-[#E5E7EB] flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={savingOnly || dispatchingCall}
            className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 font-semibold text-[#121214] transition-colors disabled:opacity-50"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {/* Action 1: Save Contact Only (No Calling) */}
            <button
              type="button"
              onClick={handleSaveContactOnly}
              disabled={savingOnly || dispatchingCall}
              className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-[#121214] font-semibold flex items-center gap-1.5 shadow-xs transition-colors disabled:opacity-50"
              title="Save contact details to pipeline without making a call"
            >
              {savingOnly ? (
                <>
                  <RotateCw className="w-3.5 h-3.5 animate-spin text-[#FF6A00]" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5 text-neutral-600" />
                  <span>Save Contact Only</span>
                </>
              )}
            </button>

            {/* Action 2: Call Now (Explicit Dispatch) */}
            <button
              type="button"
              onClick={handleCallNow}
              disabled={savingOnly || dispatchingCall}
              className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-1.5 shadow-xs transition-colors disabled:opacity-50"
              title="Confirm and dispatch outbound call immediately"
            >
              {dispatchingCall ? (
                <>
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Dispatching Call...</span>
                </>
              ) : (
                <>
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Call Now</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
