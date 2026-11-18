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
    if (!testQuery.trim()) return;
    try {
      setTesting(true);
      const res = await fetch(`/api/knowledge/retrieve?query=${encodeURIComponent(testQuery)}&agentId=${agentId}`);
      if (res.ok) {
        const data = await res.json();
        setRetrievedChunks(data.chunks || []);
      }
    } catch (err) {
      console.error('Retrieval test failed:', err);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-xs font-bold text-[#292524]">Agent Knowledge Base &amp; Business Rules</h4>
          <p className="text-[11px] text-[#78716C]">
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
        <div className="p-12 text-center flex flex-col items-center justify-center gap-2 text-xs text-[#78716C]">
          <RotateCw className="w-6 h-6 animate-spin text-[#FF6A00]" />
          <span>Loading agent knowledge documents...</span>
        </div>
      ) : documents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E7E0D5] p-12 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-stone-300 mx-auto" />
          <div className="text-xs font-semibold text-[#292524]">No knowledge documents bound to this agent</div>
          <p className="text-[11px] text-[#78716C]">
            Add product brochures, pricing sheets, or company FAQs so this agent answers customer questions accurately.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="p-4 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                    {doc.status}
                  </span>
                  <span className="text-[10px] text-[#78716C]">
                    {doc.chunk_count} Indexed Chunks
                  </span>
                </div>
                <h4 className="text-xs font-bold text-[#292524] pt-1">{doc.title}</h4>
                <p className="text-[11px] text-[#78716C] line-clamp-2">
                  {doc.file_name || 'Policy document'}
                </p>
              </div>

              <div className="pt-2 border-t border-[#E7E0D5] flex items-center justify-between text-[11px] text-[#78716C]">
                <span>Added {new Date(doc.created_at).toLocaleDateString()}</span>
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
      <div className="bg-white rounded-2xl border border-[#E7E0D5] p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#FF6A00]" />
          <h4 className="text-xs font-bold text-[#292524]">Test Knowledge Retrieval (Agent Sandbox)</h4>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Ask a question as a caller (e.g., What is the 2 BHK price?)..."
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleTestRetrieval()}
            className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-[#292524] placeholder-[#78716C] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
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

        {retrievedChunks.length > 0 && (
          <div className="p-3 bg-[#F7F5F0] rounded-xl border border-[#E7E0D5] space-y-2 text-xs">
            <div className="font-semibold text-stone-700 text-[11px]">
              Retrieved Semantic Chunks ({retrievedChunks.length}):
            </div>
            {retrievedChunks.map((ch, idx) => (
              <div key={idx} className="p-2.5 rounded-lg bg-white border border-[#E7E0D5] space-y-1">
                <div className="flex items-center justify-between text-[10px] text-[#78716C]">
                  <span>Source: {ch.documentTitle}</span>
                  <span className="font-semibold text-emerald-700">Relevance: {ch.score}%</span>
                </div>
                <p className="text-[#292524] leading-relaxed text-[11px]">{ch.chunkText}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E7E0D5] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F7F5F0] border-b border-[#E7E0D5] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#292524]">Add Knowledge to Agent</h3>
              </div>
              <button
                onClick={() => setUploadModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#292524] mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Project A Pricing &amp; Brochure Facts"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#292524] mb-1">Type</label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as any)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                >
                  <option value="policy">Business Policy &amp; Rules</option>
                  <option value="document">Product / Service Facts</option>
                  <option value="faq">Q&amp;A List</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#292524] mb-1">Content Text *</label>
                <textarea
                  rows={6}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Paste property details, pricing terms, or FAQs here..."
                  className="w-full p-3 font-sans text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E7E0D5] bg-white font-semibold"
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
