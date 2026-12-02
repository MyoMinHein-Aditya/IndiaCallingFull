'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Plus,
  RotateCw,
  Search,
  FileText,
  CheckCircle2,
  Sparkles,
  Upload,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Input,
  Textarea,
  Select,
  FormField,
  Badge,
  Modal,
  EmptyState,
  DocumentListSkeleton,
  useToast,
} from '@/components/ui';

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
  const { toast } = useToast();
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

      toast.success('Document indexed and bound to agent');
      setUploadModalOpen(false);
      setTitle('');
      setContent('');
      await fetchDocuments();
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload document');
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
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-[#17150F]">
            Agent Knowledge Base &amp; Business Rules
          </h4>
          <p className="text-xs text-[#6E6556] mt-0.5">
            Documents, FAQs, and pricing policies bound to this agent for real-time RAG fact extraction.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setUploadModalOpen(true)}
          leftIcon={<Plus className="w-3.5 h-3.5" />}
        >
          Add Knowledge Document
        </Button>
      </div>

      {/* Documents Grid */}
      {loading ? (
        <DocumentListSkeleton count={4} />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="No knowledge documents bound to this agent"
          description="Add product brochures, pricing sheets, or company FAQs so this agent answers customer questions accurately."
          action={
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setUploadModalOpen(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Knowledge Document
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documents.map((doc) => (
            <Card key={doc.id} hoverable padding="sm" className="flex flex-col justify-between space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant={doc.status === 'INDEXED' ? 'success' : doc.status === 'FAILED' ? 'error' : 'warning'}
                    dot
                    size="sm"
                  >
                    {doc.status}
                  </Badge>
                  <span className="text-[11px] font-mono text-[#6E6556]">
                    {doc.chunk_count} Indexed Chunks
                  </span>
                </div>
                <h4 className="text-sm font-semibold text-[#17150F] pt-1 line-clamp-1">{doc.title}</h4>
                <p className="text-xs text-[#6E6556] line-clamp-2">
                  {doc.file_name || 'Policy document'}
                </p>
              </div>

              <div className="pt-2.5 border-t border-[#E6DFD1] flex items-center justify-between text-[11px] text-[#6E6556]">
                <span>
                  Added {new Date(doc.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
                <span className="font-semibold text-[#0F7240] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#138A4B]" />
                  Bound to Agent
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* RAG Verification & Semantic Search Box */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FFF4E8] border border-[#FCD9B6] flex items-center justify-center text-[#E65C00]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-sm">Live RAG Retrieval Sandbox</CardTitle>
              <CardDescription className="text-xs">
                Simulate a caller question to verify indexed semantic chunks for this agent.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              type="text"
              placeholder="Ask a question as a caller (e.g., What is the 2 BHK price?)..."
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleTestRetrieval()}
              leftIcon={<Search className="w-4 h-4" />}
              className="flex-1"
            />
            <Button
              type="button"
              variant="primary"
              onClick={handleTestRetrieval}
              loading={testing}
              disabled={!testQuery.trim()}
              leftIcon={!testing ? <Search className="w-3.5 h-3.5" /> : undefined}
            >
              Test RAG
            </Button>
          </div>

          {testing && (
            <div className="p-4 bg-[#F5F1E8] rounded-xl border border-[#E6DFD1] flex items-center justify-center gap-2 text-xs text-[#6E6556]">
              <RotateCw className="w-4 h-4 motion-safe:animate-spin text-[#E65C00]" />
              <span>Searching agent knowledge base and retrieving semantic context...</span>
            </div>
          )}

          {ragError && !testing && (
            <div className="p-4 bg-[#FDF1EF] border border-[#F3C9C2] rounded-xl space-y-1.5 text-xs text-[#A61F1F]" role="alert">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 text-[#C62828] shrink-0" />
                <span>RAG Retrieval Error</span>
              </div>
              <p className="text-xs text-[#A61F1F] pl-6 leading-relaxed">{ragError}</p>
            </div>
          )}

          {ragTestExecuted && !testing && !ragError && retrievedChunks.length === 0 && (
            <div className="p-4 bg-[#FFF7E6] border border-[#F2D9A6] rounded-xl space-y-2 text-xs text-[#8F5300]">
              <div className="flex items-center gap-2 font-semibold">
                <HelpCircle className="w-4 h-4 text-[#B26A00] shrink-0" />
                <span>No relevant information found in the associated Knowledge Base.</span>
              </div>
              <div className="text-xs text-[#8F5300] pl-6 space-y-1">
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
            <div className="p-4 bg-[#F5F1E8] rounded-xl border border-[#E6DFD1] space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#E6DFD1]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#17150F]">RAG Retrieval Output</span>
                    <Badge variant="success" size="sm">
                      {retrievedChunks.length} chunk{retrievedChunks.length > 1 ? 's' : ''} retrieved
                    </Badge>
                  </div>
                  <div className="text-[11px] text-[#6E6556]">
                    <strong>Query:</strong> &ldquo;{ragTestedQuery}&rdquo;
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {retrievedChunks.map((ch, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-[#FFFDF8] border border-[#E6DFD1] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 font-semibold text-[#17150F]">
                        <FileText className="w-3.5 h-3.5 text-[#E65C00]" />
                        <span>Source: {ch.documentTitle || 'Untitled Document'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#6E6556] bg-[#F5F1E8] px-2 py-0.5 rounded-md text-[10px]">
                          ID: {(ch.chunkId || `chunk-${idx + 1}`).slice(0, 14)}...
                        </span>
                        <Badge variant="success" size="sm">
                          Relevance: {ch.score}%
                        </Badge>
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-[#F5F1E8]/70 border border-[#E6DFD1] text-[#17150F] leading-relaxed text-xs whitespace-pre-wrap font-sans">
                      {ch.chunkText}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upload Document Modal */}
      <Modal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        size="md"
        title={
          <span className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#E65C00]" />
            <span>Add Knowledge to Agent</span>
          </span>
        }
        description="Index verified business rules, brochures, or FAQs directly into this agent's RAG store."
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <FormField label="Document Title" required>
            <Input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Project A Pricing & Brochure Facts"
            />
          </FormField>

          <FormField label="Source Type">
            <Select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as any)}
              options={[
                { value: 'policy', label: 'Business Policy & Rules' },
                { value: 'document', label: 'Product / Service Facts' },
                { value: 'faq', label: 'Q&A List' },
              ]}
            />
          </FormField>

          <FormField label="Content Text" required>
            <Textarea
              rows={6}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste property details, pricing terms, or FAQs here..."
            />
          </FormField>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E6DFD1]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setUploadModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={saving}
              disabled={!title.trim() || !content.trim()}
              leftIcon={!saving ? <Upload className="w-3.5 h-3.5" /> : undefined}
            >
              Index into Knowledge Base
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
