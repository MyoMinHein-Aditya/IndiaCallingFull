'use client';

import React, { useState } from 'react';
import {
  FileText,
  ShieldCheck,
  Scale,
  PhoneCall,
  Lock,
  AlertTriangle,
  Info,
  CheckCircle2,
  Calendar,
  Download,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { PageHeader, Card, CardContent, Tabs, Badge, Button } from '@/components/ui';
import type { TabItem } from '@/components/ui';

export default function TermsAndConditionsPage() {
  const { organization } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('tos');

  const tabs: TabItem[] = [
    { id: 'tos', label: 'Terms of Service', icon: <Scale className="w-3.5 h-3.5" /> },
    { id: 'privacy', label: 'Privacy Policy', icon: <Lock className="w-3.5 h-3.5" /> },
    { id: 'aup', label: 'Acceptable Use Policy', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'ai_disclosure', label: 'AI Calling Disclosure', icon: <PhoneCall className="w-3.5 h-3.5" /> },
    { id: 'recording', label: 'Recording & Consent', icon: <FileText className="w-3.5 h-3.5" /> },
    {
      id: 'telecom',
      label: 'Telecom & DLT Compliance',
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Terms & Conditions"
        subtitle="Governing legal terms, telecom statutory standards, and acceptable use guidelines for India Calling."
        badge={
          <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
            Active &amp; Accepted
          </Badge>
        }
        actions={
          <>
            <Badge variant="neutral" icon={<Calendar className="w-3 h-3 text-[#EA580C]" />}>
              Version 2.4 • Nov 2026
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              leftIcon={<Download className="w-3.5 h-3.5 text-[#EA580C]" />}
            >
              Print / Save Copy
            </Button>
          </>
        }
      />

      <Tabs items={tabs} value={activeTab} onChange={setActiveTab} ariaLabel="Legal Documents" />

      <Card>
        <CardContent className="p-6 sm:p-8 space-y-6 text-xs sm:text-sm text-[#18181B] leading-relaxed">
          {activeTab === 'tos' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4E4E7] pb-4">
                <h2 className="text-base font-semibold text-[#18181B]">
                  India Calling SaaS Terms of Service
                </h2>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Last revised: November 19, 2026 • Document Ref: IC-TOS-2026-V2
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  1. Platform Scope &amp; Commercial Services
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  These Terms of Service govern the access and commercial usage of the India Calling
                  voice AI orchestration platform, APIs, agent studios, and telephony infrastructure
                  provided to{' '}
                  <strong className="text-[#18181B]">
                    {organization?.displayName || organization?.name || 'Customer Organization'}
                  </strong>{' '}
                  (&quot;Customer&quot;).
                </p>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  India Calling acts as a software infrastructure provider enabling enterprise
                  customers to deploy autonomous voice agents over licensed Indian telecommunication
                  networks. Customer retains full responsibility for the content of speech prompts,
                  call recipient databases, and adherence to applicable local regulations.
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  2. Account Security &amp; Authorized Personnel
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Customer is responsible for maintaining the confidentiality of API credentials,
                  session tokens, and passwords assigned to authorized organization members. Customer
                  agrees to promptly notify India Calling in the event of any unauthorized access or
                  security breach.
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  3. Billing, Telephony Usage &amp; Invoicing
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Telephony duration is billed in per-minute increments at the agreed statutory
                  rate. Usage summaries and monthly invoices are accessible directly through the
                  Billing module. India Calling invoices are subject to applicable Goods and
                  Services Tax (GST 18%).
                </p>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4E4E7] pb-4">
                <h2 className="text-base font-semibold text-[#18181B]">
                  Privacy &amp; Data Governance Policy
                </h2>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Compliant with the Digital Personal Data Protection (DPDP) Act, 2023
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  1. Information Collected &amp; Processed
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  India Calling processes customer account details, call audio streams, transcripts,
                  and lead qualification parameters strictly on behalf of the Customer as a data
                  processor.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  2. Data Storage &amp; Residency
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  All databases, call records, and customer metadata reside within verified Indian
                  data centers complying with Ministry of Electronics and Information Technology
                  (MeitY) guidelines.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  3. Data Retention &amp; Erasure
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Customer may request redaction or permanent deletion of call recordings and
                  transcripts at any time via the Settings or Compliance interfaces, subject to
                  statutory 2-year telecom Call Detail Record (CDR) retention mandates enforced by
                  the Department of Telecommunications (DoT).
                </p>
              </div>
            </div>
          )}

          {activeTab === 'aup' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4E4E7] pb-4">
                <h2 className="text-base font-semibold text-[#18181B]">
                  Acceptable Use Policy (AUP)
                </h2>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Applicable to all automated outbound dialing and conversational agents
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
                <span className="font-medium text-xs leading-relaxed">
                  Violation of the Acceptable Use Policy results in immediate suspension of telephony
                  trunks and account termination.
                </span>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">Prohibited Activities</h3>
                <ul className="list-disc pl-5 space-y-2 text-xs text-[#71717A]">
                  <li>
                    Placing automated calls without valid recipient consent or legitimate service
                    inquiry.
                  </li>
                  <li>
                    Impersonating law enforcement agencies, judiciary officials, banking
                    institutions, or government departments.
                  </li>
                  <li>
                    Engaging in predatory lending promotions, lottery scams, or fraudulent financial
                    solicitations.
                  </li>
                  <li>
                    Placing nuisance, harassment, or high-frequency repeated calls to the same
                    telephone number.
                  </li>
                  <li>
                    Attempting to bypass TRAI National Do Not Call (NDNC) scrubbing requirements.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'ai_disclosure' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4E4E7] pb-4">
                <h2 className="text-base font-semibold text-[#18181B]">
                  AI Calling &amp; Synthetic Voice Disclosure
                </h2>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Mandatory transparency and consumer trust guidelines
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  1. Transparent AI Self-Identification
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  All voice calling agents deployed on India Calling must clearly disclose their
                  automated AI nature at the beginning of the call (e.g., &quot;Namaste, I am
                  Monica, an AI assistant calling from Alaska City&quot;).
                </p>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Our Master Prompt engine automatically supports and enforces this transparency rule
                  in generated configuration templates.
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  2. Synthetic Voice Authenticity
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Synthetic text-to-speech voices provided through Sarvam, ElevenLabs, Azure, and
                  Cartesia are licensed for commercial conversational use. Voice cloning of living
                  individuals without certified notarized consent is strictly prohibited.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'recording' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4E4E7] pb-4">
                <h2 className="text-base font-semibold text-[#18181B]">
                  Call Recording &amp; Consent Framework
                </h2>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Statutory notice and consumer consent verification
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  1. Mandatory Recording Disclosure
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Whenever call recording is enabled for quality training or lead extraction, the
                  agent or interactive voice response (IVR) must deliver a clear pre-call or opening
                  recording announcement in accordance with Indian telecom guidelines:
                </p>
                <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] font-mono text-xs text-[#18181B] font-semibold">
                  &quot;This call is recorded for quality, service training, and regulatory
                  compliance purposes.&quot;
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">2. Right to Opt-Out</h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  If a customer explicitly objects to call recording or requests immediate
                  disconnection, the agent must honor the objection and terminate or transfer the
                  call politely without persistence.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'telecom' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4E4E7] pb-4">
                <h2 className="text-base font-semibold text-[#18181B]">
                  TRAI Telecom Commercial Communications Regulations
                </h2>
                <p className="text-xs text-[#71717A] mt-0.5">
                  TCCCPR 2018 Statutory Requirements for Indian Telephony
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  1. Permitted Calling Windows
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Under Telecom Regulatory Authority of India (TRAI) directives, commercial voice
                  calls must only be initiated between{' '}
                  <strong className="text-[#18181B]">09:00 AM and 07:00 PM IST</strong> on permitted
                  business days. Sunday calling and national holiday calling are restricted for
                  promotional categories.
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-sm text-[#18181B]">
                  2. Distributed Ledger Technology (DLT) Registration
                </h3>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Commercial entities placing calls or sending SMS headers must maintain active
                  Principal Entity registration on registered Indian telecom operator DLT portals
                  (Jio, Airtel, Vodafone Idea, BSNL).
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs text-[#71717A] flex items-start gap-3">
                <Info className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  Legal notice: These terms represent contractual guidelines. Nothing herein
                  constitutes formal legal advice. Organizations should consult licensed legal
                  counsel regarding their specific industry compliance requirements.
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
