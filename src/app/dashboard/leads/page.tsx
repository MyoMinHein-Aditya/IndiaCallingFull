'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users2,
  Plus,
  Upload,
  RotateCw,
  Search,
  Filter,
  PhoneCall,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  FileSpreadsheet,
  Flame,
  Sun,
  Snowflake,
  Sparkles,
} from 'lucide-react';

interface Lead {
  id: string;
  full_name: string;
  phone_e164: string;
  maskedPhone: string;
  email: string | null;
  status: string;
  campaign_name: string | null;
  dynamic_variables: Record<string, any>;
  created_at: string;
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  // Single Add Lead Form
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [savingLead, setSavingLead] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // CSV Import Form
  const [csvText, setCsvText] = useState(
    'fullName,phone,email,budget,city\nRajesh Sharma,9876543210,rajesh@example.com,75 Lakhs,Mumbai\nPriya Patel,9823456789,priya@example.com,1.2 Crore,Ahmedabad\nVikram Singh,9811223344,vikram@example.com,50 Lakhs,Delhi'
  );
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);

  const fetchLeads = async () => {
    try {
      setLoading(true);
      setError(null);
      let url = '/api/leads?limit=100';
      if (statusFilter) url += `&status=${statusFilter}`;
      if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load leads');
      const data = await res.json();
      setLeads(data.leads || []);
      setTotalLeads(data.total || 0);
    } catch (err: any) {
      setError(err.message || 'Error loading leads');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLeads();
  };

  const handleAddSingleLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName.trim() || !newPhone.trim()) return;

    try {
      setSavingLead(true);
      setAddError(null);
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newFullName.trim(),
          phone: newPhone.trim(),
          email: newEmail.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to add lead');
      }

      setAddModalOpen(false);
      setNewFullName('');
      setNewPhone('');
      setNewEmail('');
      await fetchLeads();
    } catch (err: any) {
      setAddError(err.message || 'Error saving lead');
    } finally {
      setSavingLead(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;

    try {
      setImportingCsv(true);
      setCsvError(null);

      // Parse CSV
      const lines = csvText.trim().split('\n');
      if (lines.length < 2) {
        throw new Error('CSV must contain a header row and at least one lead row');
      }

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const nameIdx = headers.indexOf('fullname') >= 0 ? headers.indexOf('fullname') : headers.indexOf('name');
      const phoneIdx = headers.indexOf('phone') >= 0 ? headers.indexOf('phone') : headers.indexOf('mobile');
      const emailIdx = headers.indexOf('email');

      if (phoneIdx === -1) {
        throw new Error('CSV must contain a "phone" column header');
      }

      const parsedLeads: any[] = [];
      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(',').map((c) => c.trim());
        if (!row[phoneIdx]) continue;

        const dynVars: Record<string, string> = {};
        headers.forEach((h, idx) => {
          if (idx !== nameIdx && idx !== phoneIdx && idx !== emailIdx && row[idx]) {
            dynVars[h] = row[idx];
          }
        });

        parsedLeads.push({
          fullName: nameIdx >= 0 && row[nameIdx] ? row[nameIdx] : 'Prospect',
          phone: row[phoneIdx],
          email: emailIdx >= 0 && row[emailIdx] ? row[emailIdx] : null,
          dynamicVariables: dynVars,
        });
      }

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leads: parsedLeads }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to import CSV');
      }

      alert(`Successfully imported ${data.insertedCount} leads!`);
      setCsvModalOpen(false);
      await fetchLeads();
    } catch (err: any) {
      setCsvError(err.message || 'Error processing CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  const handleStatusChange = async (leadId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setLeads((prev) =>
          prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteLead = async (leadId: string, name: string) => {
    if (!confirm(`Delete lead "${name}"?`)) return;
    try {
      const res = await fetch(`/api/leads/${leadId}`, { method: 'DELETE' });
      if (res.ok) {
        setLeads((prev) => prev.filter((l) => l.id !== leadId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Users2 className="w-6 h-6 text-blue-400" />
            Lead Management & Prospect Lists
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Centralized multi-tenant lead repository with dynamic customer variables, CSV imports, and status tracking.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/leads/analysis"
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors flex items-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5 text-brand" />
            AI Analysis
          </Link>
          <button
            onClick={() => setCsvModalOpen(true)}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors flex items-center gap-2"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            onClick={() => setAddModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black transition-all shadow-md shadow-brand/20 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Lead
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          {['', 'NEW', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'NOT_INTERESTED', 'DNC'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
                statusFilter === s
                  ? 'bg-brand text-black font-semibold'
                  : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {s ? s.replace('_', ' ') : 'All Leads'}
            </button>
          ))}
        </div>

        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Search leads..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg bg-zinc-900 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-brand w-48"
          />
          <button
            type="submit"
            className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Leads Table */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-brand animate-spin" />
          <p className="text-sm text-zinc-400">Loading leads...</p>
        </div>
      ) : leads.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-zinc-800 rounded-xl bg-zinc-900/20">
          <Users2 className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
          <h3 className="text-base font-medium text-zinc-300">No leads found</h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1 mb-5">
            Add your customer database or upload a CSV file to begin calling campaigns.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => setAddModalOpen(true)}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black shadow"
            >
              Add Lead
            </button>
            <button
              onClick={() => setCsvModalOpen(true)}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white"
            >
              Upload CSV
            </button>
          </div>
        </div>
      ) : (
        <div className="border border-zinc-800 rounded-xl overflow-hidden bg-[#121215]">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-zinc-900/80 text-zinc-400 border-b border-zinc-800 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-3 px-4">Lead Name</th>
                  <th className="py-3 px-4">Phone (Masked)</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Qualification / Status</th>
                  <th className="py-3 px-4">Created Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-zinc-800/30 text-zinc-300 transition-colors">
                    <td className="py-3 px-4 font-medium text-white whitespace-nowrap">
                      {lead.full_name}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-300 whitespace-nowrap">
                      {lead.maskedPhone}
                    </td>
                    <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                      {lead.email || '—'}
                    </td>
                    <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                      {lead.campaign_name || 'Direct Import'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        value={lead.status}
                        onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                        className={`text-[10px] font-bold uppercase rounded px-2 py-1 bg-zinc-900 border border-zinc-700 focus:outline-none ${
                          lead.status === 'QUALIFIED'
                            ? 'text-emerald-400 border-emerald-500/30'
                            : lead.status === 'INTERESTED'
                            ? 'text-amber-400 border-amber-500/30'
                            : lead.status === 'CONTACTED'
                            ? 'text-blue-400 border-blue-500/30'
                            : lead.status === 'NOT_INTERESTED' || lead.status === 'DNC'
                            ? 'text-rose-400 border-rose-500/30'
                            : 'text-zinc-300'
                        }`}
                      >
                        <option value="NEW">NEW</option>
                        <option value="CONTACTED">CONTACTED</option>
                        <option value="INTERESTED">INTERESTED</option>
                        <option value="QUALIFIED">QUALIFIED</option>
                        <option value="NOT_INTERESTED">NOT INTERESTED</option>
                        <option value="DNC">DNC (DO NOT CALL)</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-zinc-500 whitespace-nowrap">
                      {new Date(lead.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleDeleteLead(lead.id, lead.full_name)}
                        className="p-1.5 rounded hover:bg-rose-500/20 text-zinc-500 hover:text-rose-400 transition-colors"
                        title="Delete lead"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Single Lead Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] border border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setAddModalOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-semibold text-white text-base mb-1">Add Lead</h3>
            <p className="text-xs text-zinc-400 mb-4">Add a prospective customer contact</p>

            <form onSubmit={handleAddSingleLead} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kulkarni"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Indian Phone Number</label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-zinc-500 font-mono">+91</span>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full pl-12 pr-3 py-2 text-sm rounded-lg bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Email (Optional)</label>
                <input
                  type="email"
                  placeholder="ramesh@example.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-brand"
                />
              </div>

              {addError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                  {addError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-800 text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLead}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black shadow"
                >
                  {savingLead ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {csvModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] border border-zinc-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setCsvModalOpen(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-white text-base">Bulk Lead CSV Import</h3>
                <p className="text-xs text-zinc-400">Paste CSV data directly or import list</p>
              </div>
            </div>

            <form onSubmit={handleImportCsv} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  CSV Content (Header row required)
                </label>
                <textarea
                  rows={8}
                  required
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full p-3 text-xs font-mono rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 focus:outline-none focus:border-brand"
                />
                <p className="text-[11px] text-zinc-500 mt-1">
                  Supports custom dynamic variable columns (e.g. budget, city, property_type).
                </p>
              </div>

              {csvError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                  {csvError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-800 text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importingCsv}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black shadow flex items-center gap-2"
                >
                  {importingCsv ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Import Leads
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
