'use client';

import React, { useState, useEffect, useRef } from 'react';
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
  Edit2,
  Bot,
  Filter,
  UploadCloud,
  LayoutGrid,
  List,
  Eye,
} from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Input,
  Textarea,
  Select,
  FormField,
  Badge,
  Modal,
  Tabs,
  DataTable,
  DataTableColumn,
  PageHeader,
  EmptyState,
  DocumentListSkeleton,
  TableSkeleton,
  useToast,
  useConfirm,
} from '@/components/ui';
import { formatEventDate, formatEventDateTime } from '@/lib/utils/dateTime';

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

  // View & Filter State
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [selectedAgentFilter, setSelectedAgentFilter] = useState<string>('ALL');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('ALL');
  const [searchFilter, setSearchFilter] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const dropInputRef = useRef<HTMLInputElement | null>(null);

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

      toast.success('Knowledge source ingested and indexed!');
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

  const handleQuickFileChosen = (file: File) => {
    setSelectedFile(file);
    setTitle(file.name.replace(/\.[^/.]+$/, ''));
    setModalTab('upload');
    setAddError(null);
    setAddModalOpen(true);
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

      toast.success('Document updated and re-indexed!');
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
    if (selectedTypeFilter !== 'ALL') {
      const docType = doc.metadata?.sourceType || 'document';
      if (docType !== selectedTypeFilter) return false;
    }

    if (selectedAgentFilter !== 'ALL') {
      const associated = doc.metadata?.associatedAgentIds || [];
      if (!associated.includes(selectedAgentFilter)) return false;
    }

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      const matchTitle = doc.title.toLowerCase().includes(q);
      const matchContent = doc.content_text.toLowerCase().includes(q);
      if (!matchTitle && !matchContent) return false;
    }

    return true;
  });

  const renderStatusBadge = (doc: KnowledgeDoc, isReprocessing: boolean) => {
    if (doc.status === 'PROCESSING' || isReprocessing) {
      return (
        <Badge variant="warning" size="sm" icon={<RotateCw className="w-3 h-3 animate-spin" />}>
          PROCESSING
        </Badge>
      );
    }
    if (doc.status === 'INDEXED') {
      const chunkCount = doc.chunk_count || doc.metadata?.chunkCount || 0;
      return (
        <Badge variant="success" dot size="sm">
          INDEXED ({chunkCount} {chunkCount === 1 ? 'chunk' : 'chunks'})
        </Badge>
      );
    }
    return (
      <Badge variant="error" dot size="sm" title={doc.metadata?.error}>
        FAILED
      </Badge>
    );
  };

  const renderSourceIcon = (sourceType: string) => {
    if (sourceType === 'url') return <Globe className="w-4 h-4 text-[#2563EB]" />;
    if (sourceType === 'faq') return <HelpCircle className="w-4 h-4 text-[#D97706]" />;
    if (sourceType === 'policy') return <ShieldCheck className="w-4 h-4 text-[#16A34A]" />;
    return <FileText className="w-4 h-4 text-[#EA580C]" />;
  };

  const tableColumns: DataTableColumn<KnowledgeDoc>[] = [
    {
      key: 'title',
      header: 'Document',
      render: (doc) => {
        const sourceType = doc.metadata?.sourceType || 'document';
        return (
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center shrink-0">
              {renderSourceIcon(sourceType)}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[#18181B] truncate max-w-[260px]">{doc.title}</div>
              <div className="text-[11px] text-[#71717A] font-mono">
                {sourceType.toUpperCase()} &bull; {Math.round((doc.file_size || 0) / 1024)} KB
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'RAG Index Status',
      render: (doc) => renderStatusBadge(doc, Boolean(reprocessingIds[doc.id])),
    },
    {
      key: 'agents',
      header: 'Associated Agents',
      render: (doc) => {
        const associated = doc.metadata?.associatedAgentIds || [];
        if (associated.length === 0) {
          return <span className="text-xs text-[#71717A]">All / Unbound</span>;
        }
        return (
          <div className="flex flex-wrap gap-1">
            {associated.slice(0, 2).map((agentId) => {
              const ag = agents.find((a) => a.id === agentId);
              return (
                <Badge key={agentId} variant="neutral" size="sm">
                  {ag?.name || agentId.slice(0, 8)}
                </Badge>
              );
            })}
            {associated.length > 2 && (
              <Badge variant="neutral" size="sm">+{associated.length - 2}</Badge>
            )}
          </div>
        );
      },
    },
    {
      key: 'created_at',
      header: 'Added',
      render: (doc) => (
        <span className="text-xs text-[#71717A]">{formatEventDate(doc.created_at)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (doc) => {
        const isReprocessing = Boolean(reprocessingIds[doc.id]);
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleReprocess(doc.id)}
              loading={isReprocessing}
              leftIcon={!isReprocessing ? <RefreshCw className="w-3.5 h-3.5" /> : undefined}
            >
              Reprocess
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openEditModal(doc)}
              leftIcon={<Edit2 className="w-3.5 h-3.5" />}
            >
              Edit
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setInspectDoc(doc)}
              leftIcon={<Eye className="w-3.5 h-3.5" />}
            >
              Inspect
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Delete ${doc.title}`}
              onClick={() => handleDeleteDoc(doc.id, doc.title)}
              className="text-[#71717A] hover:text-[#DC2626] hover:bg-[#FEF2F2] px-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F4F5]">
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {/* Top Header */}
        <PageHeader
          title="Agent Knowledge Base"
          subtitle="Index business guidelines, pricing sheets, PDFs, website URLs, and FAQs for accurate real-time voice grounding."
          badge={
            <Badge variant="orange" icon={<BookOpen className="w-3 h-3" />}>
              {documents.length} Sources
            </Badge>
          }
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fetchDocs}
                disabled={loading}
                leftIcon={<RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#EA580C]' : ''}`} />}
              >
                Refresh
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setAddModalOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Add Knowledge Source
              </Button>
            </>
          }
        />

        {/* Quick Upload Dropzone & Live RAG Retrieval Playground Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Upload Dropzone Card */}
          <Card className="lg:col-span-4 flex flex-col justify-between">
            <CardHeader>
              <div>
                <CardTitle className="text-sm flex items-center gap-2">
                  <UploadCloud className="w-4 h-4 text-[#EA580C]" />
                  Quick Document Ingestion
                </CardTitle>
                <CardDescription className="text-xs">
                  Drop PDF, TXT, MD, CSV, JSON, or DOCX up to 10MB.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-0 flex-1 flex flex-col justify-between gap-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleQuickFileChosen(file);
                }}
                onClick={() => dropInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    dropInputRef.current?.click();
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all flex-1 flex flex-col items-center justify-center ${
                  isDraggingOver
                    ? 'border-[#EA580C] bg-[#FFF7ED]'
                    : 'border-[#E4E4E7] bg-[#F4F4F5]/70 hover:border-[#EA580C]/60 hover:bg-[#FFF7ED]/50'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-[#E4E4E7] flex items-center justify-center text-[#EA580C] mb-2.5 shadow-xs">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div className="text-xs font-semibold text-[#18181B]">
                  Drop file here or click to browse
                </div>
                <p className="text-[11px] text-[#71717A] mt-1">
                  Auto-chunks &amp; indexes into vector RAG store
                </p>
                <input
                  ref={dropInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.json,.csv,.docx"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleQuickFileChosen(file);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setModalTab('url');
                    setAddModalOpen(true);
                  }}
                  leftIcon={<Globe className="w-3 h-3 text-[#2563EB]" />}
                  className="text-[11px] px-2"
                >
                  URL
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setModalTab('faq');
                    setAddModalOpen(true);
                  }}
                  leftIcon={<HelpCircle className="w-3 h-3 text-[#D97706]" />}
                  className="text-[11px] px-2"
                >
                  FAQ
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setModalTab('policy');
                    setAddModalOpen(true);
                  }}
                  leftIcon={<ShieldCheck className="w-3 h-3 text-[#16A34A]" />}
                  className="text-[11px] px-2"
                >
                  Policy
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Live RAG Retrieval Test Playground */}
          <Card className="lg:col-span-8 flex flex-col">
            <CardHeader>
              <div>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Search className="w-4 h-4 text-[#EA580C]" />
                  Live RAG Retrieval Test Playground
                </CardTitle>
                <CardDescription className="text-xs">
                  Verify how your voice agents retrieve indexed chunks for real customer queries.
                </CardDescription>
              </div>
              <Badge variant="neutral" size="sm">
                {selectedAgentFilter === 'ALL' ? 'All Agents Scope' : 'Filtered Agent Scope'}
              </Badge>
            </CardHeader>

            <CardContent className="pt-0 space-y-4 flex-1">
              <form onSubmit={handleTestRetrieval} className="flex flex-col sm:flex-row gap-2">
                <Input
                  type="text"
                  value={testQuery}
                  onChange={(e) => setTestQuery(e.target.value)}
                  placeholder="Ask a question (e.g., 'What are the 2 BHK property prices in Indore?' or 'What are the cancellation terms?')..."
                  leftIcon={<Search className="w-4 h-4" />}
                  className="flex-1"
                />
                <div className="flex items-center gap-2">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={searchingRAG}
                    disabled={!testQuery.trim()}
                    leftIcon={!searchingRAG ? <Search className="w-3.5 h-3.5" /> : undefined}
                  >
                    Search Chunks
                  </Button>
                  {retrievalResults && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setRetrievalResults(null);
                        setTestQuery('');
                      }}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </form>

              {searchError && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2" role="alert">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
                  <span>{searchError}</span>
                </div>
              )}

              {retrievalResults ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#71717A] uppercase tracking-wider">
                    <span>Retrieved {retrievalResults.length} Chunks</span>
                  </div>
                  {retrievalResults.length === 0 ? (
                    <div className="text-xs text-[#71717A] p-4 bg-[#F4F4F5] border border-[#E4E4E7] rounded-xl">
                      No indexed chunks matched your query. Ensure relevant documents are in INDEXED status.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {retrievalResults.map((r, i) => (
                        <div key={i} className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#18181B] truncate">{r.documentTitle}</span>
                            <Badge variant="orange" size="sm" className="font-mono">
                              Score: {r.score}%
                            </Badge>
                          </div>
                          <p className="text-[#18181B] font-mono text-[11px] line-clamp-3 bg-white p-2.5 rounded-lg border border-[#E4E4E7]">
                            &ldquo;{r.chunkText}&rdquo;
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#F4F4F5]/70 border border-[#E4E4E7] text-xs text-[#71717A] flex items-center justify-between gap-3">
                  <span>Enter a realistic caller question above to inspect top-4 matching chunks and similarity scores.</span>
                  <Badge variant="neutral" size="sm">Top-4 Retrieval</Badge>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Filter and Search Bar */}
        <Card padding="sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
                <Filter className="w-3.5 h-3.5" />
                <span>Filters:</span>
              </div>

              <div className="w-44">
                <Select
                  value={selectedTypeFilter}
                  onChange={(e) => setSelectedTypeFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'All Source Types' },
                    { value: 'document', label: 'PDF & Files' },
                    { value: 'url', label: 'Website URLs' },
                    { value: 'faq', label: 'Manual FAQs' },
                    { value: 'policy', label: 'Business Policies' },
                  ]}
                />
              </div>

              <div className="w-48">
                <Select
                  value={selectedAgentFilter}
                  onChange={(e) => setSelectedAgentFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'All Agents' },
                    ...agents.map((a) => ({ value: a.id, label: `Agent: ${a.name}` })),
                  ]}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="w-full sm:w-64">
                <Input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search documents..."
                  leftIcon={<Search className="w-3.5 h-3.5" />}
                />
              </div>

              <div className="flex items-center bg-[#F4F4F5] p-1 rounded-xl border border-[#E4E4E7] shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  aria-label="Card View"
                  aria-pressed={viewMode === 'cards'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === 'cards' ? 'bg-white text-[#EA580C] shadow-xs' : 'text-[#71717A] hover:text-[#18181B]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-label="Table View"
                  aria-pressed={viewMode === 'table'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === 'table' ? 'bg-white text-[#EA580C] shadow-xs' : 'text-[#71717A] hover:text-[#18181B]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </Card>

        {/* Error state */}
        {error && (
          <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-3" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
            <span>{error}</span>
          </div>
        )}

        {/* Document Grid / Table */}
        {loading ? (
          viewMode === 'table' ? (
            <TableSkeleton rows={5} cols={5} />
          ) : (
            <DocumentListSkeleton count={6} />
          )
        ) : filteredDocs.length === 0 ? (
          <EmptyState
            icon={<Database className="w-5 h-5 text-[#EA580C]" />}
            title="No knowledge sources found"
            description={
              documents.length === 0
                ? 'Upload PDFs, index website URLs, or add FAQs to ground your voice agents in verified facts.'
                : 'No documents match your active filter criteria.'
            }
            action={
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setAddModalOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Add First Source
              </Button>
            }
          />
        ) : viewMode === 'table' ? (
          <DataTable
            columns={tableColumns}
            data={filteredDocs}
            rowKey={(doc) => doc.id}
            emptyTitle="No knowledge sources found"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredDocs.map((doc) => {
              const meta = doc.metadata || {};
              const sourceType = meta.sourceType || 'document';
              const isReprocessing = Boolean(reprocessingIds[doc.id]);
              const associated = meta.associatedAgentIds || [];

              return (
                <Card key={doc.id} hoverable className="flex flex-col justify-between">
                  <CardContent className="p-5 space-y-3.5">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center shrink-0">
                          {renderSourceIcon(sourceType)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-[#18181B] text-sm line-clamp-1">{doc.title}</h3>
                          <div className="text-[11px] text-[#71717A] font-mono mt-0.5">
                            {sourceType.toUpperCase()} &bull; {Math.round((doc.file_size || 0) / 1024)} KB
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {renderStatusBadge(doc, isReprocessing)}
                      </div>
                    </div>

                    {/* Error display if failed */}
                    {doc.status === 'FAILED' && meta.error && (
                      <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[11px] flex items-center gap-2">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#DC2626]" />
                        <span className="truncate">{meta.error}</span>
                      </div>
                    )}

                    {/* Excerpt */}
                    <div className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs text-[#18181B] line-clamp-3 font-mono leading-relaxed">
                      {doc.content_text}
                    </div>

                    {/* Associated Agents */}
                    {associated.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="text-[#71717A] flex items-center gap-1">
                          <Bot className="w-3.5 h-3.5 text-[#EA580C]" />
                          Associated:
                        </span>
                        {associated.map((agentId) => {
                          const ag = agents.find((a) => a.id === agentId);
                          return (
                            <Badge key={agentId} variant="neutral" size="sm">
                              {ag?.name || agentId}
                            </Badge>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>

                  {/* Card Footer Actions */}
                  <CardFooter className="flex-wrap gap-2">
                    <span className="text-[#71717A] text-[11px]">
                      {formatEventDate(doc.created_at)}
                    </span>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleReprocess(doc.id)}
                        loading={isReprocessing}
                        leftIcon={!isReprocessing ? <RefreshCw className="w-3 h-3" /> : undefined}
                      >
                        Reprocess
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(doc)}
                        leftIcon={<Edit2 className="w-3 h-3" />}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setInspectDoc(doc)}
                        leftIcon={<Eye className="w-3 h-3" />}
                      >
                        Inspect
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${doc.title}`}
                        onClick={() => handleDeleteDoc(doc.id, doc.title)}
                        className="text-[#71717A] hover:text-[#DC2626] hover:bg-[#FEF2F2] px-2"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}

        {/* ADD KNOWLEDGE SOURCE MODAL */}
        <Modal
          open={addModalOpen}
          onClose={() => {
            setAddModalOpen(false);
            resetAddForm();
          }}
          size="lg"
          title="Add Knowledge Source"
          description="Ingest verified business information for accurate voice agent grounding."
        >
          <div className="space-y-4">
            <Tabs
              variant="pills"
              value={modalTab}
              onChange={(id) => setModalTab(id as any)}
              items={[
                { id: 'upload', label: 'Upload File', icon: <UploadCloud className="w-3.5 h-3.5" /> },
                { id: 'url', label: 'Website URL', icon: <Globe className="w-3.5 h-3.5" /> },
                { id: 'faq', label: 'Manual FAQs', icon: <HelpCircle className="w-3.5 h-3.5" /> },
                { id: 'policy', label: 'Policies & Guidelines', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
              ]}
            />

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <FormField label="Source Title" hint="Optional for URLs & Files">
                <Input
                  type="text"
                  placeholder="e.g. Prestige Group 3BHK Amenities & Pricing"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </FormField>

              {modalTab === 'upload' && (
                <FormField label="Select Document (PDF, TXT, MD, CSV, JSON, DOCX — Max 10MB)">
                  <div className="border-2 border-dashed border-[#E4E4E7] rounded-xl p-6 text-center hover:border-[#EA580C] transition-colors bg-[#F4F4F5]/70">
                    <UploadCloud className="w-8 h-8 text-[#71717A] mx-auto mb-2" />
                    {selectedFile ? (
                      <div className="text-xs text-[#18181B]">
                        <span className="font-semibold text-[#EA580C]">{selectedFile.name}</span>
                        <div className="text-[#71717A] text-[11px] mt-0.5">
                          {(selectedFile.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[#71717A]">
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
                      className="mt-3 text-xs text-[#71717A] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#E4E4E7] file:text-xs file:font-semibold file:bg-white file:text-[#18181B] hover:file:bg-[#F4F4F5]"
                    />
                  </div>
                </FormField>
              )}

              {modalTab === 'url' && (
                <FormField
                  label="Website URL"
                  required
                  hint="The URL will be crawled, stripped of HTML markup, chunked, and indexed. Private IPs are protected."
                >
                  <Input
                    type="url"
                    required
                    placeholder="https://amanrealty.com/projects/green-valley"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                  />
                </FormField>
              )}

              {modalTab === 'faq' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#18181B]">
                    <span className="font-medium">FAQ Question &amp; Answer Pairs</span>
                    <button
                      type="button"
                      onClick={() => setFaqs((prev) => [...prev, { question: '', answer: '' }])}
                      className="text-[#EA580C] hover:underline text-xs font-semibold"
                    >
                      + Add Question
                    </button>
                  </div>

                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {faqs.map((faq, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-2 relative">
                        {faqs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove FAQ pair"
                            className="absolute top-2.5 right-2.5 text-[#71717A] hover:text-[#DC2626]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <Input
                          type="text"
                          placeholder={`Question ${idx + 1}`}
                          value={faq.question}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, question: val } : f)));
                          }}
                        />
                        <Textarea
                          rows={2}
                          placeholder={`Answer ${idx + 1}`}
                          value={faq.answer}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFaqs((prev) => prev.map((f, i) => (i === idx ? { ...f, answer: val } : f)));
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {modalTab === 'policy' && (
                <FormField label="Business Policy or Pricing Guidelines Content" required>
                  <Textarea
                    rows={6}
                    required
                    placeholder="Paste business operating guidelines, refund rules, warranty terms, or site visit procedures..."
                    value={contentText}
                    onChange={(e) => setContentText(e.target.value)}
                    className="font-mono text-xs"
                  />
                </FormField>
              )}

              {/* Agent Association Checkboxes */}
              {agents.length > 0 && (
                <div className="pt-2 border-t border-[#E4E4E7]">
                  <div className="text-xs font-medium text-[#18181B] mb-2">
                    Associate with Specific Voice Agents
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                    {agents.map((agent) => {
                      const isChecked = selectedAgentIds.includes(agent.id);
                      return (
                        <label
                          key={agent.id}
                          className={`p-2 rounded-xl border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-[#FFF7ED] border-[#FED7AA] text-[#18181B]'
                              : 'bg-[#F4F4F5] border-[#E4E4E7] text-[#71717A] hover:text-[#18181B]'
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
                            className="rounded border-[#E4E4E7] accent-[#EA580C]"
                          />
                          <span className="truncate font-medium">{agent.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {addError && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs" role="alert">
                  {addError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E4E7]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setAddModalOpen(false);
                    resetAddForm();
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={saving}>
                  {saving ? 'Ingesting & Indexing...' : 'Ingest & Index Source'}
                </Button>
              </div>
            </form>
          </div>
        </Modal>

        {/* EDIT DOCUMENT MODAL */}
        <Modal
          open={Boolean(editModalOpen && editingDoc)}
          onClose={() => setEditModalOpen(false)}
          size="md"
          title="Edit Knowledge Source"
          description="Updating content will automatically re-chunk and re-index this document."
        >
          {editingDoc && (
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <FormField label="Title" required>
                <Input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </FormField>

              <FormField label="Content Text" required>
                <Textarea
                  rows={8}
                  required
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="font-mono text-xs"
                />
              </FormField>

              {agents.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-[#18181B] mb-2">
                    Associated Voice Agents
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                    {agents.map((agent) => {
                      const isChecked = editAgentIds.includes(agent.id);
                      return (
                        <label
                          key={agent.id}
                          className={`p-2 rounded-xl border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-[#FFF7ED] border-[#FED7AA] text-[#18181B]'
                              : 'bg-[#F4F4F5] border-[#E4E4E7] text-[#71717A] hover:text-[#18181B]'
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
                            className="rounded border-[#E4E4E7] accent-[#EA580C]"
                          />
                          <span className="truncate font-medium">{agent.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {editError && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs" role="alert">
                  {editError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E4E7]">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={editSaving}>
                  {editSaving ? 'Saving & Re-indexing...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* INSPECTOR MODAL */}
        <Modal
          open={Boolean(inspectDoc)}
          onClose={() => setInspectDoc(null)}
          size="lg"
          title={inspectDoc?.title}
          description={
            inspectDoc
              ? `ID: ${inspectDoc.id} • Status: ${inspectDoc.status} • Chunks: ${inspectDoc.chunk_count || inspectDoc.metadata?.chunkCount || 0}`
              : undefined
          }
          footer={
            inspectDoc ? (
              <div className="w-full flex items-center justify-between text-xs text-[#71717A]">
                <span>Created {formatEventDateTime(inspectDoc.created_at)}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => setInspectDoc(null)}>
                  Close Inspector
                </Button>
              </div>
            ) : undefined
          }
        >
          {inspectDoc && (
            <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs font-mono text-[#18181B] whitespace-pre-wrap leading-relaxed max-h-[55vh] overflow-y-auto">
              {inspectDoc.content_text}
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}
