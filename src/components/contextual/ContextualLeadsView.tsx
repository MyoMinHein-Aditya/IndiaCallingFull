'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Users2,
  Search,
  RotateCw,
  Flame,
  Sun,
  Snowflake,
  Clock,
  Upload,
  FileSpreadsheet,
  X,
  PhoneCall,
  CheckCircle2,
} from 'lucide-react';

interface Lead {
  id: string;
  full_name: string;
  phone_e164: string;
  maskedPhone?: string;
  email: string | null;
  status: string;
  qualification_status: string;
  consent_status: string;
  source: string;
  notes: string | null;
  custom_message?: string | null;
  dynamic_variables?: Record<string, any>;
  call_attempts?: number;
  created_at: string;
}

interface ContextualLeadsViewProps {
  agentId?: string;
  campaignId?: string;
}

export function ContextualLeadsView({ agentId, campaignId }: ContextualLeadsViewProps) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [qualificationFilter, setQualificationFilter] = useState('ALL');
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<Array<{ row: number; error: string; name?: string; phone?: string }>>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (agentId) params.append('agentId', agentId);
      if (campaignId) params.append('campaignId', campaignId);
      if (qualificationFilter !== 'ALL') params.append('qualification', qualificationFilter);
      if (search.trim()) params.append('search', search.trim());
      params.append('limit', '50');

      const res = await fetch(`/api/leads?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setLeads(data.leads || []);
      }
    } catch (err) {
      console.error('Failed to fetch contextual leads:', err);
    } finally {
      setLoading(false);
    }
  }, [agentId, campaignId, qualificationFilter, search]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleImportCsv = async () => {
    if (!campaignId || !csvText.trim()) return;
    try {
      setImporting(true);
      setImportNotice(null);
      setImportErrors([]);

      const res = await fetch(`/api/campaigns/${campaignId}/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          csvContent: csvText,
          confirmConsent: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to import CSV');
      }

      const notice = `Import completed: ${data.importedCount || 0} new contact(s) added, ${data.reusedCount || 0} existing contact(s) reused, ${data.duplicateCount || 0} intra-batch duplicate(s) skipped.`;
      setImportNotice(notice);

      if (data.errors && data.errors.length > 0) {
        setImportErrors(data.errors);
      } else {
        setTimeout(() => {
          setCsvModalOpen(false);
          setCsvText('');
          setImportNotice(null);
        }, 1200);
      }

      await fetchLeads();
    } catch (err: any) {
      setImportNotice(err.message || 'Error processing CSV');
      console.error('CSV import failed:', err);
    } finally {
      setImporting(false);
    }
  };

  const renderQualBadge = (qual: string) => {
    switch (qual) {
      case 'HOT':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <Flame className="w-2.5 h-2.5 text-rose-500 fill-rose-500" />
            HOT
          </span>
        );
      case 'WARM':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Sun className="w-2.5 h-2.5 text-amber-500" />
            WARM
          </span>
        );
      case 'COLD':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Snowflake className="w-2.5 h-2.5 text-blue-400" />
            COLD
          </span>
        );
      case 'CALLBACK_REQUESTED':
      case 'CALLBACK_REQUIRED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            <Clock className="w-2.5 h-2.5 text-purple-500" />
            CALLBACK
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-stone-50 text-stone-600 border border-stone-200">
            {qual || 'UNQUALIFIED'}
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Search lead name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] placeholder-[#78716C] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E7E0D5] text-xs font-semibold overflow-x-auto">
            {['ALL', 'HOT', 'WARM', 'COLD', 'CALLBACK_REQUESTED'].map((q) => (
              <button
                key={q}
                onClick={() => setQualificationFilter(q)}
                className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
                  qualificationFilter === q
                    ? 'bg-[#FF6A00] text-white shadow-xs'
                    : 'text-[#78716C] hover:text-[#292524]'
                }`}
              >
                {q.replace('_', ' ')}
              </button>
            ))}
          </div>

          {campaignId && (
            <button
              onClick={() => setCsvModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Leads</span>
            </button>
          )}

          <button
            onClick={fetchLeads}
            className="p-2 rounded-xl border border-[#E7E0D5] bg-white hover:bg-stone-50 text-stone-500"
            title="Refresh Leads"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Leads Table */}
      {loading ? (
        <div className="p-12 text-center flex flex-col items-center justify-center gap-2 text-xs text-[#78716C]">
          <RotateCw className="w-6 h-6 animate-spin text-[#FF6A00]" />
          <span>Loading qualified leads...</span>
        </div>
      ) : leads.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E7E0D5] p-12 text-center space-y-2">
          <Users2 className="w-8 h-8 text-stone-300 mx-auto" />
          <div className="text-xs font-semibold text-[#292524]">No leads associated yet</div>
          <p className="text-[11px] text-[#78716C]">
            Leads targeted or contacted by this {agentId ? 'agent' : 'campaign'} will appear here with qualification rankings.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E7E0D5] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] border-b border-[#E7E0D5] text-[#78716C] uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-2.5 px-3.5">Customer Name</th>
                  <th className="py-2.5 px-3.5">Phone (E.164)</th>
                  <th className="py-2.5 px-3.5">Qualification</th>
                  <th className="py-2.5 px-3.5">Consent</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D5]">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#F7F5F0]/50 transition-colors">
                    <td className="py-2.5 px-3.5 font-semibold text-[#292524]">
                      {lead.full_name}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-[11px] text-[#78716C]">
                      {lead.maskedPhone || lead.phone_e164}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {renderQualBadge(lead.qualification_status)}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <span className="text-[10px] font-medium text-stone-600">
                        {lead.consent_status || 'CONSENT_GRANTED'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-stone-100 text-stone-700">
                        {lead.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right">
                      <button
                        onClick={() => setSelectedLead(lead)}
                        className="px-2 py-1 rounded-lg border border-[#E7E0D5] bg-white hover:bg-[#F7F5F0] text-[11px] font-semibold text-[#292524]"
                      >
                        View Notes
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lead Details Modal */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E7E0D5] shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F7F5F0] border-b border-[#E7E0D5] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#292524]">{selectedLead.full_name}</h3>
                <p className="text-[11px] font-mono text-[#78716C]">{selectedLead.phone_e164}</p>
              </div>
              <button
                onClick={() => setSelectedLead(null)}
                className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5]">
                <span className="text-[#78716C]">Qualification:</span>
                <div>{renderQualBadge(selectedLead.qualification_status)}</div>
              </div>

              {(selectedLead.custom_message || selectedLead.dynamic_variables?.message || selectedLead.dynamic_variables?.custom_message) && (
                <div>
                  <div className="font-semibold text-[#292524] mb-1">Custom Message / Prompt:</div>
                  <div className="p-3 rounded-xl bg-orange-50/60 border border-orange-200 text-[#292524] leading-relaxed">
                    {selectedLead.custom_message || selectedLead.dynamic_variables?.message || selectedLead.dynamic_variables?.custom_message}
                  </div>
                </div>
              )}

              <div>
                <div className="font-semibold text-[#292524] mb-1">Customer Notes / Extractions:</div>
                <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-[#292524] leading-relaxed">
                  {selectedLead.notes || 'No specific notes recorded for this contact.'}
                </div>
              </div>

              {selectedLead.dynamic_variables && Object.keys(selectedLead.dynamic_variables).length > 0 && (
                <div>
                  <div className="font-semibold text-[#292524] mb-1">Custom Attributes:</div>
                  <pre className="p-2.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] font-mono text-[10px] text-stone-700 overflow-x-auto">
                    {JSON.stringify(selectedLead.dynamic_variables, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {csvModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E7E0D5] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F7F5F0] border-b border-[#E7E0D5] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#292524]">Import Leads CSV</h3>
              </div>
              <button
                onClick={() => setCsvModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <p className="text-[#78716C]">
                Supported headers: <code>fullName, phone, message, notes, [custom CRM fields]</code>
              </p>
              <textarea
                rows={5}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={"fullName,phone,message,notes\nRohit Verma,+919876543211,Special VIP offer,Wakad Pune"}
                className="w-full p-3 font-mono text-[11px] rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
              />

              {importNotice && (
                <div className={`p-3 rounded-xl border text-xs leading-relaxed ${
                  importNotice.includes('Error') || importNotice.includes('Failed')
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}>
                  {importNotice}
                </div>
              )}

              {importErrors.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1 p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                  <div className="font-semibold">Row-level notices:</div>
                  {importErrors.map((err, i) => (
                    <div key={i}>
                      Row {err.row}: {err.error} {err.phone ? `(${err.phone})` : ''}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E7E0D5] bg-white font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleImportCsv}
                  disabled={importing || !csvText.trim()}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-2 disabled:opacity-50"
                >
                  {importing ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>Import Leads</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
