'use client';

/** Turns a dispatch error response into one clear sentence (TRAI window, suppression list, etc.). */
function dispatchMessage(res: Response, data: any, fallback: string): string {
  const reason: string = data?.reason || data?.message || '';
  const err: string = data?.error || '';
  if (res.status === 422) {
    return reason || (err && !/^[A-Z_]+$/.test(err) ? err : 'This number is on the suppression list (do not call), so no call was placed.');
  }
  if (res.status === 403 && /TRAI|calling hours/i.test(`${err} ${reason}`)) {
    return `${reason || 'Outside the permitted calling window.'} Calls can be placed between 09:00 and 21:00 IST.`;
  }
  return reason || (err && !/^[A-Z_]+$/.test(err) ? err : '') || fallback;
}

import React, { useState, useEffect } from 'react';
import {
  PhoneCall,
  User,
  Building2,
  BookmarkCheck,
  AlertTriangle,
} from 'lucide-react';
import {
  Modal,
  ModalFooter,
  Button,
  Input,
  Textarea,
  Select,
  FormField,
  IndiaPhoneInput,
  useToast,
} from '@/components/ui';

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
  const { toast } = useToast();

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

  useEffect(() => {
    if (!isOpen) return;
    setCustomerName(defaultName);
    setPhoneNumber(defaultPhone);
    setErrorBanner(null);

    const fetchAgents = async () => {
      try {
        setLoadingAgents(true);
        const res = await fetch('/api/agents');
        if (res.ok) {
          const data = await res.json();
          const agentList: AgentOption[] = data.agents || [];
          setAgents(agentList);
          if (agentList.length > 0) {
            setAgentId((prev) =>
              prev && agentList.some((a) => a.id === prev) ? prev : agentList[0].id
            );
          }
        }
      } catch {
        // Fallback silently
      } finally {
        setLoadingAgents(false);
      }
    };

    fetchAgents();
  }, [isOpen, defaultName, defaultPhone]);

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

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(dispatchMessage(res, data, 'Failed to save customer contact'));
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

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(dispatchMessage(res, data, 'Failed to dispatch call'));
      }

      toast.success(
        `Call dispatched to ${customerName} (${data.executionId ? data.executionId.slice(0, 8) : 'initiated'})`
      );
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorBanner(err.message || 'Error dispatching call');
      toast.error(err.message || 'Error dispatching call');
    } finally {
      setDispatchingCall(false);
    }
  };

  const isBusy = savingOnly || dispatchingCall;

  return (
    <Modal
      open={isOpen}
      onClose={() => {
        if (!isBusy) onClose();
      }}
      closeOnBackdropClick={!isBusy}
      closeOnEscape={!isBusy}
      size="lg"
      title={
        <span className="inline-flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-[#FFF4E8] border border-[#FCD9B6] flex items-center justify-center text-[#E65C00]">
            <PhoneCall className="w-4 h-4" />
          </span>
          <span>Single Customer Call</span>
        </span>
      }
      description="Dispatch a direct outbound AI agent call or save contact to the Leads pipeline."
      contentClassName="space-y-5"
    >
      {errorBanner && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-semibold">Unable to Proceed</div>
            <div className="mt-0.5">{errorBanner}</div>
          </div>
        </div>
      )}

      {/* Required Contact Details */}
      <div className="space-y-3.5">
        <div className="text-[11px] font-semibold text-[#6E6556] flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-[#E65C00]" />
          <span>Contact Details</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField label="Customer Name" required>
            <Input
              type="text"
              required
              placeholder="e.g. Amit Sharma"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </FormField>

          <FormField label="Phone Number (+91)" required>
            <IndiaPhoneInput
              value={phoneNumber}
              onChange={setPhoneNumber}
              placeholder="98765 43210"
              required
            />
          </FormField>
        </div>

        <FormField
          label="Assigned AI Agent"
          required
          hint="The AI voice persona that will execute the call and interview the customer."
        >
          <Select
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            disabled={loadingAgents}
          >
            {agents.length === 0 ? (
              <option value="">No agents available</option>
            ) : (
              agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}{' '}
                  {a.is_subagent
                    ? `(Sub-Agent: ${a.agent_role || 'Assistant'})`
                    : '(Main)'}
                </option>
              ))
            )}
          </Select>
        </FormField>
      </div>

      {/* Optional Customer Context */}
      <div className="pt-4 border-t border-[#E6DFD1] space-y-3.5">
        <div className="text-[11px] font-semibold text-[#6E6556] flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-[#6E6556]" />
          <span>Customer Context &amp; Preferences (Optional)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField label="Company / Organization">
            <Input
              type="text"
              placeholder="e.g. Apex Enterprises"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </FormField>

          <FormField label="Location / City">
            <Input
              type="text"
              placeholder="e.g. Indore, MP"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField label="Project / Product Interest">
            <Input
              type="text"
              placeholder="e.g. Alaska City Phase 2"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
            />
          </FormField>

          <FormField label="Preferred Language">
            <Select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
            >
              <option value="Hinglish">Hinglish (Hindi + English)</option>
              <option value="Hindi">Hindi</option>
              <option value="English">English</option>
              <option value="Marathi">Marathi</option>
              <option value="Gujarati">Gujarati</option>
            </Select>
          </FormField>
        </div>

        <FormField label="Customer Requirement">
          <Input
            type="text"
            placeholder="e.g. Looking for 1500 sq ft residential plot with 40-50L budget"
            value={requirement}
            onChange={(e) => setRequirement(e.target.value)}
          />
        </FormField>

        <FormField label="Internal Notes">
          <Textarea
            rows={2}
            placeholder="e.g. Met at property expo. Wants callback after 5 PM."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>
      </div>

      <ModalFooter className="-mx-5 -mb-5 mt-5 justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={isBusy}
        >
          Cancel
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSaveContactOnly}
            loading={savingOnly}
            disabled={dispatchingCall}
            leftIcon={<BookmarkCheck className="w-3.5 h-3.5 text-[#6E6556]" />}
            title="Save contact details to pipeline without making a call"
          >
            Save Contact Only
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleCallNow}
            loading={dispatchingCall}
            disabled={savingOnly}
            leftIcon={<PhoneCall className="w-3.5 h-3.5" />}
            title="Confirm and dispatch outbound call immediately"
          >
            Call Now
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  );
}
