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

export default function TermsAndConditionsPage() {
  const { organization } = useAuth();
  const [activeTab, setActiveTab] = useState<'tos' | 'privacy' | 'aup' | 'ai_disclosure' | 'recording' | 'telecom'>('tos');

  const tabs = [
    { id: 'tos', label: 'Terms of Service', icon: Scale },
    { id: 'privacy', label: 'Privacy Policy', icon: Lock },
    { id: 'aup', label: 'Acceptable Use Policy', icon: ShieldCheck },
    { id: 'ai_disclosure', label: 'AI Calling Disclosure', icon: PhoneCall },
    { id: 'recording', label: 'Recording & Consent', icon: FileText },
    { id: 'telecom', label: 'Telecom & DLT Compliance', icon: AlertTriangle },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#121214] flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-[#FF6A00]" />
            Terms &amp; Conditions
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Governing legal terms, telecom statutory standards, and acceptable use guidelines for India Calling.
          </p>
        </div>

        {/* Version & Status Badge */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] hover:bg-[#F4F5F7] text-xs font-semibold text-neutral-800 shadow-2xs transition-all"
          >
            <Download className="w-3.5 h-3.5 text-[#FF6A00]" />
            <span>Print / Save Copy</span>
          </button>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-xs shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-[#FF6A00]" />
            <span className="text-[#52525B]">Version 2.4</span>
            <span className="text-[#1C1917] font-bold">• Nov 2026</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 font-bold shadow-2xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
            <span>Active &amp; Accepted</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2 overflow-x-auto scrollbar-none text-xs font-semibold">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#FF6A00] text-white shadow-xs'
                  : 'bg-white text-[#71717A] hover:text-[#121214] hover:bg-[#F4F5F7] border border-[#E5E7EB]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content Area */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-8 shadow-xs space-y-6 text-xs text-[#121214] leading-relaxed">
        {/* TAB 1: TERMS OF SERVICE */}
        {activeTab === 'tos' && (
          <div className="space-y-5">
            <div className="border-b border-[#E5E7EB] pb-4">
              <h2 className="text-base font-bold text-[#1C1917]">India Calling SaaS Terms of Service</h2>
              <p className="text-[11px] text-[#52525B] mt-0.5">Last revised: November 19, 2026 • Document Ref: IC-TOS-2026-V2</p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">1. Platform Scope &amp; Commercial Services</h3>
              <p className="text-[#3F3F46]">
                These Terms of Service govern the access and commercial usage of the India Calling voice AI orchestration platform, APIs, agent studios, and telephony infrastructure provided to <strong className="text-[#1C1917]">{organization?.displayName || organization?.name || 'Customer Organization'}</strong> (&quot;Customer&quot;).
              </p>
              <p className="text-[#3F3F46]">
                India Calling acts as a software infrastructure provider enabling enterprise customers to deploy autonomous voice agents over licensed Indian telecommunication networks. Customer retains full responsibility for the content of speech prompts, call recipient databases, and adherence to applicable local regulations.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">2. Account Security &amp; Authorized Personnel</h3>
              <p className="text-[#3F3F46]">
                Customer is responsible for maintaining the confidentiality of API credentials, session tokens, and passwords assigned to authorized organization members. Customer agrees to promptly notify India Calling in the event of any unauthorized access or security breach.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">3. Billing, Telephony Usage &amp; Invoicing</h3>
              <p className="text-[#3F3F46]">
                Telephony duration is billed in per-minute increments at the agreed statutory rate. Usage summaries and monthly invoices are accessible directly through the Billing module. India Calling invoices are subject to applicable Goods and Services Tax (GST 18%).
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: PRIVACY POLICY */}
        {activeTab === 'privacy' && (
          <div className="space-y-5">
            <div className="border-b border-[#E5E7EB] pb-4">
              <h2 className="text-base font-bold text-[#1C1917]">Privacy &amp; Data Governance Policy</h2>
              <p className="text-[11px] text-[#52525B] mt-0.5">Compliant with the Digital Personal Data Protection (DPDP) Act, 2023</p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">1. Information Collected &amp; Processed</h3>
              <p className="text-[#3F3F46]">
                India Calling processes customer account details, call audio streams, transcripts, and lead qualification parameters strictly on behalf of the Customer as a data processor.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">2. Data Storage &amp; Residency</h3>
              <p className="text-[#3F3F46]">
                All databases, call records, and customer metadata reside within verified Indian data centers complying with Ministry of Electronics and Information Technology (MeitY) guidelines.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">3. Data Retention &amp; Erasure</h3>
              <p className="text-[#3F3F46]">
                Customer may request redaction or permanent deletion of call recordings and transcripts at any time via the Settings or Compliance interfaces, subject to statutory 2-year telecom Call Detail Record (CDR) retention mandates enforced by the Department of Telecommunications (DoT).
              </p>
            </div>
          </div>
        )}

        {/* TAB 3: ACCEPTABLE USE POLICY */}
        {activeTab === 'aup' && (
          <div className="space-y-5">
            <div className="border-b border-[#E5E7EB] pb-4">
              <h2 className="text-base font-bold text-[#1C1917]">Acceptable Use Policy (AUP)</h2>
              <p className="text-[11px] text-[#52525B] mt-0.5">Applicable to all automated outbound dialing and conversational agents</p>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-3 shadow-2xs">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <span className="font-medium text-xs leading-relaxed">
                Violation of the Acceptable Use Policy results in immediate suspension of telephony trunks and account termination.
              </span>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">Prohibited Activities</h3>
              <ul className="list-disc pl-5 space-y-2 text-[#3F3F46]">
                <li>Placing automated calls without valid recipient consent or legitimate service inquiry.</li>
                <li>Impersonating law enforcement agencies, judiciary officials, banking institutions, or government departments.</li>
                <li>Engaging in predatory lending promotions, lottery scams, or fraudulent financial solicitations.</li>
                <li>Placing nuisance, harassment, or high-frequency repeated calls to the same telephone number.</li>
                <li>Attempting to bypass TRAI National Do Not Call (NDNC) scrubbing requirements.</li>
              </ul>
            </div>
          </div>
        )}

        {/* TAB 4: AI CALLING DISCLOSURE */}
        {activeTab === 'ai_disclosure' && (
          <div className="space-y-5">
            <div className="border-b border-[#E5E7EB] pb-4">
              <h2 className="text-base font-bold text-[#1C1917]">AI Calling &amp; Synthetic Voice Disclosure</h2>
              <p className="text-[11px] text-[#52525B] mt-0.5">Mandatory transparency and consumer trust guidelines</p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">1. Transparent AI Self-Identification</h3>
              <p className="text-[#3F3F46]">
                All voice calling agents deployed on India Calling must clearly disclose their automated AI nature at the beginning of the call (e.g., &quot;Namaste, I am Monica, an AI assistant calling from Alaska City&quot;).
              </p>
              <p className="text-[#3F3F46]">
                Our Master Prompt engine automatically supports and enforces this transparency rule in generated configuration templates.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">2. Synthetic Voice Authenticity</h3>
              <p className="text-[#3F3F46]">
                Synthetic text-to-speech voices provided through Sarvam, ElevenLabs, Azure, and Cartesia are licensed for commercial conversational use. Voice cloning of living individuals without certified notarized consent is strictly prohibited.
              </p>
            </div>
          </div>
        )}

        {/* TAB 5: RECORDING & CONSENT */}
        {activeTab === 'recording' && (
          <div className="space-y-5">
            <div className="border-b border-[#E5E7EB] pb-4">
              <h2 className="text-base font-bold text-[#1C1917]">Call Recording &amp; Consent Framework</h2>
              <p className="text-[11px] text-[#52525B] mt-0.5">Statutory notice and consumer consent verification</p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">1. Mandatory Recording Disclosure</h3>
              <p className="text-[#3F3F46]">
                Whenever call recording is enabled for quality training or lead extraction, the agent or interactive voice response (IVR) must deliver a clear pre-call or opening recording announcement in accordance with Indian telecom guidelines:
              </p>
              <div className="p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] font-mono text-xs text-[#1C1917] font-semibold">
                &quot;This call is recorded for quality, service training, and regulatory compliance purposes.&quot;
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">2. Right to Opt-Out</h3>
              <p className="text-[#3F3F46]">
                If a customer explicitly objects to call recording or requests immediate disconnection, the agent must honor the objection and terminate or transfer the call politely without persistence.
              </p>
            </div>
          </div>
        )}

        {/* TAB 6: TELECOM & DLT COMPLIANCE */}
        {activeTab === 'telecom' && (
          <div className="space-y-5">
            <div className="border-b border-[#E5E7EB] pb-4">
              <h2 className="text-base font-bold text-[#1C1917]">TRAI Telecom Commercial Communications Regulations</h2>
              <p className="text-[11px] text-[#52525B] mt-0.5">TCCCPR 2018 Statutory Requirements for Indian Telephony</p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">1. Permitted Calling Windows</h3>
              <p className="text-[#3F3F46]">
                Under Telecom Regulatory Authority of India (TRAI) directives, commercial voice calls must only be initiated between <strong className="text-[#1C1917]">09:00 AM and 07:00 PM IST</strong> on permitted business days. Sunday calling and national holiday calling are restricted for promotional categories.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-sm text-[#1C1917]">2. Distributed Ledger Technology (DLT) Registration</h3>
              <p className="text-[#3F3F46]">
                Commercial entities placing calls or sending SMS headers must maintain active Principal Entity registration on registered Indian telecom operator DLT portals (Jio, Airtel, Vodafone Idea, BSNL).
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-xs text-[#52525B] flex items-start gap-3 shadow-2xs">
              <Info className="w-4 h-4 text-[#FF6A00] shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                Legal notice: These terms represent contractual guidelines. Nothing herein constitutes formal legal advice. Organizations should consult licensed legal counsel regarding their specific industry compliance requirements.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}