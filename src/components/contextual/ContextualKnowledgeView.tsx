'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Plus,
  RotateCw,
  Search,
  FileText,
  CheckCircle2,
  Trash2,
  Sparkles,
  Layers,
  X,
  Upload,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';

interface KnowledgeDoc {
  id: string;
  title: string;
  file_name?: string;
  file_type?: string;
  status: string;
  chunk_count: number;
  metadata?: any;
  created_at: string;
}

interface ContextualKnowledgeViewProps {
  agentId: string;
}

export function ContextualKnowledgeView({ agentId }: ContextualKnowledgeViewProps) {
  const [documents, setDocuments] = useState<KnowledgeDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sourceType, setSourceType] = useState<'policy' | 'document' | 'faq'>('policy');
  const [saving, setSaving] = useState(false);
  const [testQuery, setTestQuery] = useState('');
  const [testing, setTesting] = useState(false);
  const [retrievedChunks, setRetrievedChunks] = useState<any[]>([]);
  const [ragTestedQuery, setRagTestedQuery] = useState<string>('');
  const [ragTestExecuted, setRagTestExecuted] = useState<boolean>(false);
  const [ragError, setRagError] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/knowledge?agentId=${agentId}`);
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.documents || []);
      }
    } catch (err) {
      console.error('Failed to fetch contextual knowledge:', err);
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    try {
      setSaving(true);
      const res = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          contentText: content.trim(),
          sourceType,
          associatedAgentIds: [agentId],
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to upload document');
      }

      setUploadModalOpen(false);
      setTitle('');
      setContent('');
      await fetchDocuments();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleTestRetrieval = async () => {
    const q = testQuery.trim();
    if (!q) return;
    try {
      setTesting(true);
      setRagError(null);
      setRagTestedQuery(q);
      const res = await fetch(`/api/knowledge/retrieve?query=${encodeURIComponent(q)}&agentId=${encodeURIComponent(agentId)}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Retrieval failed with HTTP ${res.status}`);
      }
      const data = await res.json();
      const chunks = Array.isArray(data.results) ? data.results : (Array.isArray(data.chunks) ? data.chunks : []);
      setRetrievedChunks(chunks);
      setRagTestExecuted(true);
    } catch (err: any) {
      console.error('Retrieval test failed:', err);
      setRagError(err.message || 'Retrieval failed. Please verify agent knowledge configuration.');
      setRetrievedChunks([]);
      setRagTestExecuted(true);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-xs font-bold text-[#121214]">Agent Knowledge Base &amp; Business Rules</h4>
          <p className="text-[11px] text-[#71717A]">
            Documents, FAQs, and pricing policies bound to this agent for real-time RAG fact extraction.
          </p>
        </div>

        <button
          onClick={() => setUploadModalOpen(true)}
          className="px-3 py-1.5 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Knowledge Document</span>
        </button>
      </div>

      {/* Documents Grid */}
      {loading ? (
        <div className="p-12 text-center flex flex-col items-center justify-center gap-2 text-xs text-[#71717A]">
          <RotateCw className="w-6 h-6 animate-spin text-[#FF6A00]" />
          <span>Loading agent knowledge documents...</span>
        </div>
      ) : documents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-neutral-300 mx-auto" />
          <div className="text-xs font-semibold text-[#121214]">No knowledge documents bound to this agent</div>
          <p className="text-[11px] text-[#71717A]">
            Add product brochures, pricing sheets, or company FAQs so this agent answers customer questions accurately.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="p-4 rounded-2xl bg-white border border-[#E5E7EB] shadow-xs flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                    {doc.status}
                  </span>
                  <span className="text-[10px] text-[#71717A]">
                    {doc.chunk_count} Indexed Chunks
                  </span>
                </div>
                <h4 className="text-xs font-bold text-[#121214] pt-1">{doc.title}</h4>
                <p className="text-[11px] text-[#71717A] line-clamp-2">
                  {doc.file_name || 'Policy document'}
                </p>
              </div>

              <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-[#71717A]">
                <span>Added {new Date(doc.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })}</span>
                <span className="font-semibold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Bound to Agent
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* RAG Verification & Semantic Search Box */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#FF6A00]" />
          <h4 className="text-xs font-bold text-[#121214]">Test Knowledge Retrieval (Agent Sandbox)</h4>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Ask a question as a caller (e.g., What is the 2 BHK price?)..."
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleTestRetrieval()}
            className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-[#121214] placeholder-[#71717A] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
          />
          <button
            onClick={handleTestRetrieval}
            disabled={testing || !testQuery.trim()}
            className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            {testing ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Test RAG</span>
          </button>
        </div>

        {/* Retrieval Output Section - Rendered Directly Below Input */}
        {testing && (
          <div className="p-4 bg-[#F4F5F7] rounded-xl border border-[#E5E7EB] flex items-center justify-center gap-2 text-xs text-[#71717A]">
            <RotateCw className="w-4 h-4 animate-spin text-[#FF6A00]" />
            <span>Searching agent knowledge base and retrieving semantic context...</span>
          </div>
        )}

        {ragError && !testing && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-1.5 text-xs text-rose-800">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>RAG Retrieval Error</span>
            </div>
            <p className="text-[11px] text-rose-700 pl-6 leading-relaxed">{ragError}</p>
          </div>
        )}

        {ragTestExecuted && !testing && !ragError && retrievedChunks.length === 0 && (
          <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2 text-xs text-amber-900">
            <div className="flex items-center gap-2 font-semibold">
              <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>No relevant information found in the associated Knowledge Base.</span>
            </div>
            <div className="text-[11px] text-amber-800/90 pl-6 space-y-1">
              <div>
                <strong>Original Query:</strong> &ldquo;{ragTestedQuery}&rdquo;
              </div>
              <p>
                No semantic chunks exceeded the relevance threshold for this agent. Ensure related facts or keywords are included in the documents bound to this agent.
              </p>
            </div>
          </div>
        )}

        {ragTestExecuted && !testing && !ragError && retrievedChunks.length > 0 && (
          <div className="p-4 bg-[#F4F5F7] rounded-xl border border-[#E5E7EB] space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-[#E5E7EB]">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#121214] text-xs">RAG Retrieval Output</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    STATUS: SUCCESS ({retrievedChunks.length} chunk{retrievedChunks.length > 1 ? 's' : ''} retrieved)
                  </span>
                </div>
                <div className="text-[11px] text-[#71717A]">
                  <strong>Original Query:</strong> &ldquo;{ragTestedQuery}&rdquo;
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {retrievedChunks.map((ch, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-white border border-[#E5E7EB] shadow-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    <div className="flex items-center gap-1.5 font-semibold text-[#121214]">
                      <FileText className="w-3.5 h-3.5 text-[#FF6A00]" />
                      <span>Source: {ch.documentTitle || 'Untitled Document'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded-md text-[10px]">
                        ID: {(ch.chunkId || `chunk-${idx + 1}`).slice(0, 14)}...
                      </span>
                      <span className="font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md text-[10px]">
                        Relevance: {ch.score}%
                      </span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#E5E7EB]/70 text-[#121214] leading-relaxed text-[11px] whitespace-pre-wrap font-sans">
                    {ch.chunkText}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">Add Knowledge to Agent</h3>
              </div>
              <button
                onClick={() => setUploadModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#121214] mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Project A Pricing &amp; Brochure Facts"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#121214] mb-1">Type</label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as any)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                >
                  <option value="policy">Business Policy &amp; Rules</option>
                  <option value="document">Product / Service Facts</option>
                  <option value="faq">Q&amp;A List</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#121214] mb-1">Content Text *</label>
                <textarea
                  rows={6}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Paste property details, pricing terms, or FAQs here..."
                  className="w-full p-3 font-sans text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !title.trim() || !content.trim()}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {saving ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>Index into Knowledge Base</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
