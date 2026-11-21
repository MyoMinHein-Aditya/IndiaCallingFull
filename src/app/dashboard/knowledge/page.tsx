'use client';

import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Plus,
  RotateCw,
  FileText,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  Database,
  Search,
  Globe,
  HelpCircle,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  Edit2,
  Bot,
  Filter,
  UploadCloud,
  FileCheck,
  Layers,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface KnowledgeDoc {
  id: string;
  title: string;
  file_name: string;
  file_type: string;
  file_size: number;
  status: 'PROCESSING' | 'INDEXED' | 'FAILED';
  content_text: string;
  chunk_count?: number;
  metadata?: {
    sourceType?: 'document' | 'url' | 'faq' | 'policy';
    sourceUrl?: string;
    chunkCount?: number;
    error?: string;
    faqs?: Array<{ question: string; answer: string }>;
    associatedAgentIds?: string[];
    lastIndexedAt?: string;
  };
  created_at: string;
}

interface AgentSummary {
  id: string;
  name: string;
}

export default function KnowledgePage() {
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [documents, setDocuments] = useState<KnowledgeDoc[]>([]);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter State
  const [selectedAgentFilter, setSelectedAgentFilter] = useState<string>('ALL');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('ALL');
  const [searchFilter, setSearchFilter] = useState('');

  // Retrieval / Testing RAG State
  const [testQuery, setTestQuery] = useState('');
  const [retrievalResults, setRetrievalResults] = useState<any[] | null>(null);
  const [searchingRAG, setSearchingRAG] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Add Modal State
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'upload' | 'url' | 'faq' | 'policy'>('upload');
  const [title, setTitle] = useState('');
  const [contentText, setContentText] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [faqs, setFaqs] = useState<Array<{ question: string; answer: string }>>([
    { question: '', answer: '' },
  ]);
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<KnowledgeDoc | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editAgentIds, setEditAgentIds] = useState<string[]>([]);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Reprocessing state map
  const [reprocessingIds, setReprocessingIds] = useState<Record<string, boolean>>({});

  // Inspector State
  const [inspectDoc, setInspectDoc] = useState<KnowledgeDoc | null>(null);

  const fetchDocs = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/knowledge');
      if (!res.ok) throw new Error('Failed to load knowledge documents');
      const data = await res.json();
      setDocuments(data.documents || []);
    } catch (err: any) {
      setError(err.message || 'Error loading documents');
    } finally {
      setLoading(false);
    }
  };

  const fetchAgents = async () => {
    try {
      const res = await fetch('/api/agents');
      if (res.ok) {
        const data = await res.json();
        setAgents((data.agents || []).map((a: any) => ({ id: a.id, name: a.name })));
      }
    } catch {
      // Ignore if agents fail to load
    }
  };

  useEffect(() => {
    fetchDocs();
    fetchAgents();
  }, []);

  // Handle RAG Search Test
  const handleTestRetrieval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testQuery.trim()) return;

    try {
      setSearchingRAG(true);
      setSearchError(null);
      const res = await fetch('/api/knowledge/retrieve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: testQuery.trim(),
          agentId: selectedAgentFilter !== 'ALL' ? selectedAgentFilter : undefined,
          limit: 4,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Retrieval search failed.');
      setRetrievalResults(data.results || []);
    } catch (err: any) {
      setSearchError(err.message || 'Error during retrieval test.');
    } finally {
      setSearchingRAG(false);
    }
  };

  // Handle Add Document Submission
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setAddError(null);

    try {
      if (modalTab === 'upload') {
        if (!selectedFile) {
          throw new Error('Please choose a file to upload.');
        }

        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('title', title.trim() || selectedFile.name);
        formData.append('associatedAgentIds', JSON.stringify(selectedAgentIds));

        const res = await fetch('/api/knowledge', {
          method: 'POST',
          body: formData,
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'File upload failed.');
      } else if (modalTab === 'url') {
        if (!sourceUrl.trim()) throw new Error('Website URL is required.');

        const res = await fetch('/api/knowledge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim() || sourceUrl.trim(),
            sourceType: 'url',
            sourceUrl: sourceUrl.trim(),
            associatedAgentIds: selectedAgentIds,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'URL ingestion failed.');
      } else if (modalTab === 'faq') {
        const validFaqs = faqs.filter((f) => f.question.trim() && f.answer.trim());
        if (validFaqs.length === 0) {
          throw new Error('Please add at least one complete Question and Answer.');
        }

        const res = await fetch('/api/knowledge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim() || 'Frequently Asked Questions',
            sourceType: 'faq',
            faqs: validFaqs,
            associatedAgentIds: selectedAgentIds,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'FAQ creation failed.');
      } else if (modalTab === 'policy') {
        if (!title.trim() || !contentText.trim()) {
          throw new Error('Policy title and content are required.');
        }

        const res = await fetch('/api/knowledge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            sourceType: 'policy',
            contentText: contentText.trim(),
            associatedAgentIds: selectedAgentIds,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Policy creation failed.');
      }

      setAddModalOpen(false);
      resetAddForm();
      await fetchDocs();
    } catch (err: any) {
      setAddError(err.message || 'Failed to save knowledge source.');
    } finally {
      setSaving(false);
    }
  };

  const resetAddForm = () => {
    setTitle('');
    setContentText('');
    setSourceUrl('');
    setSelectedFile(null);
    setFaqs([{ question: '', answer: '' }]);
    setSelectedAgentIds([]);
    setAddError(null);
  };

  // Handle Reprocessing
  const handleReprocess = async (docId: string) => {
    try {
      setReprocessingIds((prev) => ({ ...prev, [docId]: true }));
      const res = await fetch('/api/knowledge/reprocess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: docId }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reprocessing failed.');

      toast.success('Document reprocessed and vectors synchronized!');
      await fetchDocs();
    } catch (err: any) {
      toast.error(`Reprocessing error: ${err.message}`);
    } finally {
      setReprocessingIds((prev) => ({ ...prev, [docId]: false }));
    }
  };

  // Handle Edit
  const openEditModal = (doc: KnowledgeDoc) => {
    setEditingDoc(doc);
    setEditTitle(doc.title);
    setEditContent(doc.content_text);
    setEditAgentIds(doc.metadata?.associatedAgentIds || []);
    setEditError(null);
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc) return;

    try {
      setEditSaving(true);
      setEditError(null);

      const res = await fetch('/api/knowledge', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingDoc.id,
          title: editTitle.trim(),
          contentText: editContent.trim(),
          associatedAgentIds: editAgentIds,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update document.');

      setEditModalOpen(false);
      await fetchDocs();
    } catch (err: any) {
      setEditError(err.message || 'Error updating document.');
    } finally {
      setEditSaving(false);
    }
  };

  // Handle Delete
  const handleDeleteDoc = async (id: string, docTitle: string) => {
    const agreed = await confirm({
      title: 'Delete Knowledge Document',
      message: `Permanently delete "${docTitle}" and all its indexed vector chunks? This cannot be undone.`,
      confirmText: 'Permanently Delete',
      variant: 'danger',
    });
    if (!agreed) return;

    try {
      const res = await fetch(`/api/knowledge?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete.');

      toast.success('Document and vector chunks deleted successfully');
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      if (inspectDoc?.id === id) setInspectDoc(null);
    } catch (err: any) {
      toast.error(`Delete error: ${err.message}`);
    }
  };

  // Filtered documents
  const filteredDocs = documents.filter((doc) => {
    // Type filter
    if (selectedTypeFilter !== 'ALL') {
      const docType = doc.metadata?.sourceType || 'document';
      if (docType !== selectedTypeFilter) return false;
    }

    // Agent filter
    if (selectedAgentFilter !== 'ALL') {
      const associated = doc.metadata?.associatedAgentIds || [];
      if (!associated.includes(selectedAgentFilter)) return false;
    }

    // Search filter
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      const matchTitle = doc.title.toLowerCase().includes(q);
      const matchContent = doc.content_text.toLowerCase().includes(q);
      if (!matchTitle && !matchContent) return false;
    }

    return true;
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-[#FF6A00]" />
            Agent Knowledge Base
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Index business guidelines, pricing sheets, PDFs, website URLs, and FAQs for accurate voice grounding.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchDocs}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-[#E5E7EB] flex items-center gap-2 transition-colors"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm flex items-center gap-2 transition-all"
          >
            <Plus className="w-4 h-4 text-white" />
            Add Knowledge Source
          </button>
        </div>
      </div>

      {/* RAG Retrieval Verification Card */}
      <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[#FF6A00]" />
            <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">
              Test Agent Grounding & Search Retrieval (RAG)
            </h3>
          </div>
          <span className="text-[11px] text-neutral-500">
            Searches only successfully indexed chunks for your organization
          </span>
        </div>

        <form onSubmit={handleTestRetrieval} className="flex gap-2">
          <input
            type="text"
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
            placeholder="Ask a question (e.g., 'What are the 2 BHK property prices in Indore?' or 'What are the cancellation terms?')..."
            className="flex-1 px-4 py-2.5 text-xs rounded-lg bg-white border border-[#E5E7EB] focus:border-[#FF6A00] focus:ring-1 focus:ring-[#FF6A00]/25 text-neutral-900 placeholder-neutral-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={searchingRAG || !testQuery.trim()}
            className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm flex items-center gap-2 disabled:opacity-50"
          >
            {searchingRAG ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            Search Chunks
          </button>
          {retrievalResults && (
            <button
              type="button"
              onClick={() => {
                setRetrievalResults(null);
                setTestQuery('');
              }}
              className="px-3 py-2 text-xs rounded-lg bg-neutral-100 border border-[#E5E7EB] text-neutral-600 hover:text-neutral-900"
            >
              Clear
            </button>
          )}
        </form>

        {searchError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {searchError}
          </div>
        )}

        {retrievalResults && (
          <div className="pt-2 space-y-2">
            <div className="text-[11px] font-semibold text-neutral-600 uppercase">
              Retrieved {retrievalResults.length} Chunks:
            </div>
            {retrievalResults.length === 0 ? (
              <p className="text-xs text-neutral-500 italic p-3 bg-[#F4F5F7] border border-[#E5E7EB] rounded-lg">
                No indexed chunks matched your query. Ensure relevant documents are in INDEXED status.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {retrievalResults.map((r, i) => (
                  <div key={i} className="p-3 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] text-xs space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-neutral-900 truncate max-w-[200px]">{r.documentTitle}</span>
                      <span className="px-1.5 py-0.5 rounded bg-orange-100 text-[#FF6A00] font-mono font-semibold">
                        Score: {r.score}%
                      </span>
                    </div>
                    <p className="text-neutral-700 font-mono text-[11px] line-clamp-3 bg-white p-2 rounded border border-[#E5E7EB]">
                      "{r.chunkText}"
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-[#E5E7EB] shadow-sm">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500 mr-2">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter:</span>
          </div>

          {/* Type Filter */}
          <select
            value={selectedTypeFilter}
            onChange={(e) => setSelectedTypeFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-700 focus:outline-none focus:border-[#FF6A00]"
          >
            <option value="ALL">All Source Types</option>
            <option value="document">PDF & Files</option>
            <option value="url">Website URLs</option>
            <option value="faq">Manual FAQs</option>
            <option value="policy">Business Policies</option>
          </select>

          {/* Agent Association Filter */}
          <select
            value={selectedAgentFilter}
            onChange={(e) => setSelectedAgentFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-700 focus:outline-none focus:border-[#FF6A00]"
          >
            <option value="ALL">All Agents</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                Agent: {a.name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Search documents..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-[#FF6A00]"
          />
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Document Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
          <p className="text-sm text-neutral-500">Loading knowledge base...</p>
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#E5E7EB] rounded-xl bg-white space-y-3 shadow-xs">
          <Database className="w-12 h-12 text-neutral-400 mx-auto" />
          <h3 className="text-base font-semibold text-neutral-900">No knowledge sources found</h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            {documents.length === 0
              ? 'Upload PDFs, index website URLs, or add FAQs to ground your voice agents in verified facts.'
              : 'No documents match your active filter criteria.'}
          </p>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm mt-2"
          >
            Add First Source
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredDocs.map((doc) => {
            const meta = doc.metadata || {};
            const sourceType = meta.sourceType || 'document';
            const chunkCount = doc.chunk_count || meta.chunkCount || 0;
            const isReprocessing = reprocessingIds[doc.id];
            const associated = meta.associatedAgentIds || [];

            return (
              <div
                key={doc.id}
                className="p-5 rounded-xl border border-[#E5E7EB] bg-white space-y-3 hover:border-neutral-400 transition-colors flex flex-col justify-between shadow-sm"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      {sourceType === 'url' ? (
                        <Globe className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                      ) : sourceType === 'faq' ? (
                        <HelpCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      ) : sourceType === 'policy' ? (
                        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <FileText className="w-5 h-5 text-fuchsia-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <h3 className="font-semibold text-neutral-900 text-sm line-clamp-1">{doc.title}</h3>
                        <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                          {sourceType.toUpperCase()} • {Math.round((doc.file_size || 0) / 1024)} KB
                        </div>
                      </div>
                    </div>

                    {/* Accurate Status Badge */}
                    <div className="flex flex-col items-end gap-1">
                      {doc.status === 'INDEXED' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          INDEXED ({chunkCount} {chunkCount === 1 ? 'chunk' : 'chunks'})
                        </span>
                      ) : doc.status === 'PROCESSING' || isReprocessing ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                          <RotateCw className="w-3 h-3 animate-spin text-amber-600" />
                          PROCESSING
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1" title={meta.error}>
                          <AlertCircle className="w-3 h-3 text-rose-600" />
                          FAILED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Error display if failed */}
                  {doc.status === 'FAILED' && meta.error && (
                    <div className="mt-2.5 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-center gap-2">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                      <span className="truncate">{meta.error}</span>
                    </div>
                  )}

                  {/* Excerpt */}
                  <div className="p-3 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] mt-3 text-xs text-neutral-700 line-clamp-3 font-mono">
                    {doc.content_text}
                  </div>

                  {/* Associated Agents */}
                  {associated.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-neutral-500 flex items-center gap-1">
                        <Bot className="w-3 h-3" />
                        Associated:
                      </span>
                      {associated.map((agentId) => {
                        const ag = agents.find((a) => a.id === agentId);
                        return (
                          <span key={agentId} className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 border border-[#E5E7EB] font-medium">
                            {ag?.name || agentId}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
                  <span className="text-neutral-500 text-[11px]">
                    {new Date(doc.created_at).toLocaleDateString()}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReprocess(doc.id)}
                      disabled={isReprocessing}
                      className="px-2 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-[#E5E7EB] text-[11px] flex items-center gap-1"
                      title="Reprocess and re-index document"
                    >
                      <RefreshCw className={`w-3 h-3 ${isReprocessing ? 'animate-spin' : ''}`} />
                      Reprocess
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(doc)}
                      className="px-2 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-[#E5E7EB] text-[11px] flex items-center gap-1"
                      title="Edit source"
                    >
                      <Edit2 className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectDoc(doc)}
                      className="px-2 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-[#E5E7EB] text-[11px]"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(doc.id, doc.title)}
                      className="p-1 rounded text-neutral-400 hover:text-rose-600 transition-colors"
                      title="Delete document and chunks"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADD KNOWLEDGE SOURCE MODAL */}
      {addModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                setAddModalOpen(false);
                resetAddForm();
              }}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-semibold text-neutral-900 text-base mb-1">Add Knowledge Source</h3>
            <p className="text-xs text-neutral-500 mb-4">
              Ingest verified business information for accurate voice agent grounding.
            </p>

            {/* Ingestion Mode Tabs */}
            <div className="flex items-center gap-1.5 border-b border-[#E5E7EB] pb-3 mb-4 text-xs overflow-x-auto">
              <button
                type="button"
                onClick={() => setModalTab('upload')}
                className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 ${
                  modalTab === 'upload' ? 'bg-[#FF6A00] text-white font-semibold shadow-sm' : 'text-neutral-600 hover:text-neutral-900 hover:bg-[#F4F5F7] border border-[#E5E7EB]'
                }`}
              >
                <UploadCloud className="w-3.5 h-3.5" />
                Upload PDF / File
              </button>
              <button
                type="button"
                onClick={() => setModalTab('url')}
                className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 ${
                  modalTab === 'url' ? 'bg-[#FF6A00] text-white font-semibold shadow-sm' : 'text-neutral-600 hover:text-neutral-900 hover:bg-[#F4F5F7] border border-[#E5E7EB]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Website URL
              </button>
              <button
                type="button"
                onClick={() => setModalTab('faq')}
                className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 ${
                  modalTab === 'faq' ? 'bg-[#FF6A00] text-white font-semibold shadow-sm' : 'text-neutral-600 hover:text-neutral-900 hover:bg-[#F4F5F7] border border-[#E5E7EB]'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Manual FAQs
              </button>
              <button
                type="button"
                onClick={() => setModalTab('policy')}
                className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 ${
                  modalTab === 'policy' ? 'bg-[#FF6A00] text-white font-semibold shadow-sm' : 'text-neutral-600 hover:text-neutral-900 hover:bg-[#F4F5F7] border border-[#E5E7EB]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Policies & Guidelines
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              {/* Common Title Field */}
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Source Title <span className="text-neutral-500">(Optional for URLs & Files)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Prestige Group 3BHK Amenities & Pricing"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              {/* 1. UPLOAD FILE TAB */}
              {modalTab === 'upload' && (
                <div className="space-y-3">
                  <label className="block text-xs font-medium text-neutral-700">
                    Select Document (PDF, TXT, MD, CSV, JSON — Max 10MB)
                  </label>
                  <div className="border-2 border-dashed border-[#E5E7EB] rounded-xl p-6 text-center hover:border-[#FF6A00] transition-colors bg-[#F4F5F7]">
                    <UploadCloud className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
                    {selectedFile ? (
                      <div className="text-xs text-neutral-900">
                        <span className="font-semibold text-[#FF6A00]">{selectedFile.name}</span>
                        <div className="text-neutral-500 text-[11px] mt-0.5">
                          {(selectedFile.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-500">
                        Drag and drop or click to choose document
                      </p>
                    )}
                    <input
                      type="file"
                      accept=".pdf,.txt,.md,.json,.csv,.docx"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setSelectedFile(e.target.files[0]);
                          if (!title) setTitle(e.target.files[0].name.replace(/\.[^/.]+$/, ''));
                        }
                      }}
                      className="mt-3 text-xs text-neutral-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-neutral-100 file:text-neutral-700 hover:file:bg-neutral-200"
                    />
                  </div>
                </div>
              )}

              {/* 2. WEBSITE URL TAB */}
              {modalTab === 'url' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">Website URL</label>
                    <input
                      type="url"
                      required
                      placeholder="https://amanrealty.com/projects/green-valley"
                      value={sourceUrl}
                      onChange={(e) => setSourceUrl(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                    />
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    The URL will be crawled, stripped of HTML markup, chunked, and indexed. Private IPs are protected.
                  </p>
                </div>
              )}

              {/* 3. FAQ BUILDER TAB */}
              {modalTab === 'faq' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-neutral-700">
                    <span className="font-medium">FAQ Question & Answer Pairs</span>
                    <button
                      type="button"
                      onClick={() => setFaqs((prev) => [...prev, { question: '', answer: '' }])}
                      className="text-[#FF6A00] hover:underline text-[11px] font-medium"
                    >
                      + Add Question
                    </button>
                  </div>

                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {faqs.map((faq, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] space-y-2 relative">
                        {faqs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                            className="absolute top-2 right-2 text-neutral-400 hover:text-rose-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <input
                          type="text"
                          placeholder={`Question ${idx + 1}`}
                          value={faq.question}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, question: val } : f)));
                          }}
                          className="w-full px-2.5 py-1.5 text-xs rounded bg-white border border-[#E5E7EB] text-neutral-900 focus:border-[#FF6A00]"
                        />
                        <textarea
                          rows={2}
                          placeholder={`Answer ${idx + 1}`}
                          value={faq.answer}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, answer: val } : f)));
                          }}
                          className="w-full px-2.5 py-1.5 text-xs rounded bg-white border border-[#E5E7EB] text-neutral-900 focus:border-[#FF6A00]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. POLICIES & GUIDELINES TAB */}
              {modalTab === 'policy' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Business Policy or Pricing Guidelines Content
                    </label>
                    <textarea
                      rows={6}
                      required
                      placeholder="Paste business operating guidelines, refund rules, warranty terms, or site visit procedures..."
                      value={contentText}
                      onChange={(e) => setContentText(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00] font-mono"
                    />
                  </div>
                </div>
              )}

              {/* Agent Association Checkboxes */}
              {agents.length > 0 && (
                <div className="pt-2 border-t border-[#E5E7EB]">
                  <label className="block text-xs font-medium text-neutral-700 mb-2">
                    Associate with Specific Voice Agents:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                    {agents.map((agent) => {
                      const isChecked = selectedAgentIds.includes(agent.id);
                      return (
                        <label
                          key={agent.id}
                          className={`p-2 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-orange-50 border-[#FF6A00]/40 text-neutral-900'
                              : 'bg-[#F4F5F7] border-[#E5E7EB] text-neutral-600 hover:text-neutral-900'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedAgentIds((prev) => [...prev, agent.id]);
                              } else {
                                setSelectedAgentIds((prev) => prev.filter((id) => id !== agent.id));
                              }
                            }}
                            className="rounded border-[#E5E7EB] text-[#FF6A00] focus:ring-0"
                          />
                          <span className="truncate">{agent.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {addError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {addError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => {
                    setAddModalOpen(false);
                    resetAddForm();
                  }}
                  className="px-4 py-2 text-xs font-medium rounded-lg text-neutral-600 hover:text-neutral-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      Ingesting & Indexing...
                    </>
                  ) : (
                    'Ingest & Index Source'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT DOCUMENT MODAL */}
      {editModalOpen && editingDoc && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setEditModalOpen(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-semibold text-neutral-900 text-base mb-1">Edit Knowledge Source</h3>
            <p className="text-xs text-neutral-500 mb-4">
              Updating content will automatically re-chunk and re-index this document.
            </p>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Content Text</label>
                <textarea
                  rows={8}
                  required
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00] font-mono"
                />
              </div>

              {agents.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-2">
                    Associated Voice Agents:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                    {agents.map((agent) => {
                      const isChecked = editAgentIds.includes(agent.id);
                      return (
                        <label
                          key={agent.id}
                          className={`p-2 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-orange-50 border-[#FF6A00]/40 text-neutral-900'
                              : 'bg-[#F4F5F7] border-[#E5E7EB] text-neutral-600 hover:text-neutral-900'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setEditAgentIds((prev) => [...prev, agent.id]);
                              } else {
                                setEditAgentIds((prev) => prev.filter((id) => id !== agent.id));
                              }
                            }}
                            className="rounded border-[#E5E7EB] text-[#FF6A00] focus:ring-0"
                          />
                          <span className="truncate">{agent.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {editError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {editError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg text-neutral-600 hover:text-neutral-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {editSaving ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      Saving & Re-indexing...
                    </>
                  ) : (
                    'Save Changes'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INSPECTOR MODAL */}
      {inspectDoc && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-2xl w-full p-6 shadow-2xl relative max-h-[85vh] flex flex-col">
            <button
              type="button"
              onClick={() => setInspectDoc(null)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-semibold text-neutral-900 text-base mb-1">{inspectDoc.title}</h3>
            <div className="text-xs text-neutral-500 font-mono mb-4">
              ID: {inspectDoc.id} • Status: {inspectDoc.status} • Chunks: {inspectDoc.chunk_count || inspectDoc.metadata?.chunkCount || 0}
            </div>

            <div className="p-4 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-xs font-mono text-neutral-800 overflow-y-auto flex-1 whitespace-pre-wrap">
              {inspectDoc.content_text}
            </div>

            <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-neutral-500">
              <span>Created {new Date(inspectDoc.created_at).toLocaleString()}</span>
              <button
                type="button"
                onClick={() => setInspectDoc(null)}
                className="px-4 py-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-[#E5E7EB]"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
