/**
 * India Calling — Enterprise Knowledge Base & RAG Ingestion Service
 * 
 * Provides:
 * - Multi-source ingestion: Documents (PDF, TXT, MD, CSV, JSON), URLs, FAQs, Policies
 * - Cryptographic duplicate source detection (SHA-256 fingerprinting)
 * - Strict organization-level isolation and tenant boundary enforcement
 * - Secure file validation & 10MB size limits
 * - Document chunking and persistent indexing in `public.knowledge_chunks`
 * - Cascade chunk cleanup on document deletion
 * - Document reprocessing workflows
 * - Agent association & retrieval ranking
 * - Accurate status tracking (PROCESSING -> INDEXED or FAILED)
 */

import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { db } from '@/lib/db/db';
import { auditService } from './auditService';

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const SUPPORTED_FILE_EXTENSIONS = ['.pdf', '.txt', '.md', '.json', '.csv', '.doc', '.docx'];

export type KnowledgeSourceType = 'document' | 'url' | 'faq' | 'policy';
export type KnowledgeStatus = 'PROCESSING' | 'INDEXED' | 'FAILED';

export interface KnowledgeDocument {
  id: string;
  organization_id: string;
  title: string;
  file_name: string;
  file_type: string;
  file_size: number;
  status: KnowledgeStatus;
  content_text: string;
  metadata: {
    sourceType?: KnowledgeSourceType;
    sourceUrl?: string;
    contentHash?: string;
    chunkCount?: number;
    error?: string;
    faqs?: Array<{ question: string; answer: string }>;
    associatedAgentIds?: string[];
    lastIndexedAt?: string;
    [key: string]: any;
  };
  created_at: string;
  updated_at: string;
}

export interface KnowledgeChunk {
  id: string;
  document_id: string;
  organization_id: string;
  chunk_index: number;
  chunk_text: string;
  token_count: number;
  metadata: Record<string, any>;
  created_at: string;
}

export interface IngestDocumentInput {
  organizationId: string;
  title: string;
  sourceType: KnowledgeSourceType;
  contentText?: string;
  fileBuffer?: Buffer;
  fileName?: string;
  fileType?: string;
  sourceUrl?: string;
  faqs?: Array<{ question: string; answer: string }>;
  associatedAgentIds?: string[];
  actorUserId?: string;
}

export class KnowledgeService {
  /**
   * Robust extraction of readable text from PDF buffers.
   */
  extractTextFromPdfBuffer(buffer: Buffer): string {
    try {
      const raw = buffer.toString('binary');
      const textPieces: string[] = [];

      // 1. Locate all stream...endstream blocks
      let pos = 0;
      while (pos < raw.length) {
        const streamStartIdx = raw.indexOf('stream', pos);
        if (streamStartIdx === -1) break;

        // Header before stream to check /Filter
        const headerStart = Math.max(0, streamStartIdx - 500);
        const headerChunk = raw.substring(headerStart, streamStartIdx);
        const isFlate = headerChunk.includes('/FlateDecode');

        // Actual stream content starts after 'stream\r\n' or 'stream\n'
        let contentStart = streamStartIdx + 6;
        if (raw[contentStart] === '\r') contentStart++;
        if (raw[contentStart] === '\n') contentStart++;

        const streamEndIdx = raw.indexOf('endstream', contentStart);
        if (streamEndIdx === -1) break;

        const streamBuffer = buffer.subarray(contentStart, streamEndIdx);

        let decompressed: string = '';
        if (isFlate) {
          try {
            const inflated = zlib.inflateSync(streamBuffer);
            decompressed = inflated.toString('utf8');
          } catch {
            // If inflation fails, try raw
            decompressed = streamBuffer.toString('utf8');
          }
        } else {
          decompressed = streamBuffer.toString('utf8');
        }

        // Extract text from text blocks: (string) Tj or [(str1)(str2)] TJ
        const tjRegex = /\(([^)]+)\)\s*Tj/g;
        let tjMatch;
        while ((tjMatch = tjRegex.exec(decompressed)) !== null) {
          const clean = tjMatch[1].replace(/\\([()\\])/g, '$1').trim();
          if (clean.length > 0) textPieces.push(clean);
        }

        const tjArrayRegex = /\[(.*?)\]\s*TJ/g;
        let tjArrMatch;
        while ((tjArrMatch = tjArrayRegex.exec(decompressed)) !== null) {
          const inner = tjArrMatch[1];
          const innerStrings = inner.match(/\(([^)]+)\)/g);
          if (innerStrings) {
            const combined = innerStrings
              .map((s) => s.slice(1, -1).replace(/\\([()\\])/g, '$1'))
              .join('');
            if (combined.trim().length > 0) textPieces.push(combined.trim());
          }
        }

        pos = streamEndIdx + 9;
      }

      let extracted = textPieces.join(' ').replace(/\s+/g, ' ').trim();

      // Fallback: if stream extraction didn't yield text, scan readable ASCII chunks
      if (!extracted) {
        const asciiStrings = raw.match(/[A-Za-z0-9\s.,;:'"?!₹@#%&()_\-–—/]{4,}/g);
        if (asciiStrings && asciiStrings.length > 0) {
          extracted = asciiStrings
            .filter((s) => !/^(stream|endstream|xref|trailer|obj|endobj)/i.test(s.trim()))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
        }
      }

      if (!extracted) {
        throw new Error('PDF contains no extractable text. Please ensure the document is not an image-only scan or encrypted.');
      }

      return extracted;
    } catch (err: any) {
      throw new Error(`PDF text extraction error: ${err.message}`);
    }
  }

  /**
   * Validates and extracts text from external URLs with SSRF protection.
   */
  async extractTextFromUrl(urlStr: string): Promise<{ title: string; text: string }> {
    let url: URL;
    try {
      url = new URL(urlStr);
    } catch {
      throw new Error('Invalid URL format.');
    }

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('Only HTTP and HTTPS URLs are supported.');
    }

    // SSRF Protection: Block loopback and private networks
    const host = url.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)
    ) {
      throw new Error('Access to private or local network hosts is strictly prohibited.');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000); // 12 second timeout

    try {
      const res = await fetch(url.href, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'IndiaCalling-KnowledgeBot/2.0 (+https://indiacalling.ai)',
          Accept: 'text/html,text/plain,application/xhtml+xml',
        },
      });

      if (!res.ok) {
        throw new Error(`Failed to fetch URL: HTTP ${res.status} ${res.statusText}`);
      }

      const html = await res.text();

      // Extract title
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const title = titleMatch ? titleMatch[1].trim() : url.hostname;

      // Clean HTML: Remove scripts, styles, navigations, footers, headers
      let clean = html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
        .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, ' ')
        .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, ' ')
        .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/\s+/g, ' ')
        .trim();

      if (!clean || clean.length < 20) {
        throw new Error('Webpage returned insufficient readable content.');
      }

      return { title, text: clean };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error('Website URL request timed out after 12 seconds.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Computes SHA-256 fingerprint hash of string content.
   */
  computeContentHash(content: string): string {
    return crypto.createHash('sha256').update(content.trim()).digest('hex');
  }

  /**
   * Chunks text using a sliding window with overlap.
   */
  chunkText(text: string, maxWords = 150, overlapWords = 30): Array<{ chunkIndex: number; chunkText: string; tokenCount: number }> {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return [];

    const words = clean.split(' ');
    if (words.length <= maxWords) {
      return [{ chunkIndex: 0, chunkText: clean, tokenCount: words.length }];
    }

    const chunks: Array<{ chunkIndex: number; chunkText: string; tokenCount: number }> = [];
    let startIdx = 0;
    let chunkIdx = 0;

    while (startIdx < words.length) {
      const endIdx = Math.min(startIdx + maxWords, words.length);
      const chunkWords = words.slice(startIdx, endIdx);
      const chunkText = chunkWords.join(' ');

      chunks.push({
        chunkIndex: chunkIdx++,
        chunkText,
        tokenCount: chunkWords.length,
      });

      if (endIdx >= words.length) break;
      startIdx += maxWords - overlapWords;
    }

    return chunks;
  }

  /**
   * Stores document chunks in `public.knowledge_chunks`.
   */
  async indexDocumentChunks(
    documentId: string,
    organizationId: string,
    text: string,
    docMetadata: Record<string, any> = {}
  ): Promise<number> {
    const chunks = this.chunkText(text);

    await db.transaction(async (client) => {
      // 1. Delete existing chunks for this document
      await client.query(
        `DELETE FROM public.knowledge_chunks WHERE document_id = $1 AND organization_id = $2;`,
        [documentId, organizationId]
      );

      // 2. Insert new chunks
      for (const chunk of chunks) {
        await client.query(
          `
        INSERT INTO public.knowledge_chunks (
          document_id,
          organization_id,
          chunk_index,
          chunk_text,
          token_count,
          metadata
        ) VALUES ($1, $2, $3, $4, $5, $6);
        `,
          [
            documentId,
            organizationId,
            chunk.chunkIndex,
            chunk.chunkText,
            chunk.tokenCount,
            JSON.stringify({
              ...docMetadata,
              chunkIndex: chunk.chunkIndex,
            }),
          ]
        );
      }

      // 3. Update document status to INDEXED with accurate chunk count
      await client.query(
        `
      UPDATE public.knowledge_documents
      SET 
        status = 'INDEXED',
        metadata = jsonb_set(
          jsonb_set(metadata, '{chunkCount}', $2::jsonb),
          '{lastIndexedAt}',
          to_jsonb(timezone('utc', now())::text)
        ),
        updated_at = timezone('utc', now())
      WHERE id = $1 AND organization_id = $3;
      `,
        [documentId, JSON.stringify(chunks.length), organizationId]
      );

      // Flag organization agents to PENDING sync so they pick up new knowledge
      await client.query(
        `UPDATE public.agents
       SET sync_status = 'PENDING', updated_at = NOW()
       WHERE organization_id = $1 AND sync_status = 'SYNCED';`,
        [organizationId]
      );
    });

    return chunks.length;
  }

  /**
   * Retrieves and formats active indexed knowledge base content for an agent.
   */
  async getKnowledgePromptForAgent(
    organizationId: string,
    agentId?: string,
    associatedDocIds?: string[]
  ): Promise<string> {
    const queryParts = [
      `organization_id = $1`,
      `status = 'INDEXED'`
    ];
    const params: any[] = [organizationId];

    if (associatedDocIds && associatedDocIds.length > 0) {
      params.push(associatedDocIds);
      queryParts.push(`id = ANY($${params.length})`);
    } else if (agentId) {
      params.push(agentId);
      queryParts.push(`(
      metadata->'associatedAgentIds' IS NULL OR 
      metadata->'associatedAgentIds' = '[]'::jsonb OR 
      metadata->'associatedAgentIds' ? $${params.length}
    )`);
    }

    const res = await db.query(
      `SELECT id, title, content_text, metadata 
     FROM public.knowledge_documents 
     WHERE ${queryParts.join(' AND ')} 
     ORDER BY updated_at DESC LIMIT 5`,
      params
    );

    if (!res.rows || res.rows.length === 0) {
      return '';
    }

    const sections: string[] = ['Use the following approved organizational knowledge & FAQs to answer caller questions accurately:'];

    for (const doc of res.rows) {
      const title = doc.title || 'Document';
      if (doc.content_text) {
        const snippet = doc.content_text.length > 1200
          ? doc.content_text.substring(0, 1200) + '... [remaining section indexed]'
          : doc.content_text;
        sections.push(`\n[APPROVED REFERENCE: ${title}]\n${snippet}`);
      }
      const faqs = doc.metadata?.faqs;
      if (Array.isArray(faqs) && faqs.length > 0) {
        sections.push(`\n[FAQ SECTION: ${title}]`);
        for (const faq of faqs) {
          if (faq.question && faq.answer) {
            sections.push(`Q: ${faq.question}\nA: ${faq.answer}`);
          }
        }
      }
    }

    return sections.join('\n');
  }

  /**
   * Ingests a new knowledge source into the organization knowledge base.
   */
  async ingestKnowledgeDocument(input: IngestDocumentInput): Promise<KnowledgeDocument> {
    const { organizationId, sourceType } = input;
    let title = (input.title || '').trim();
    let contentText = '';
    let fileName = input.fileName || '';
    let fileType = input.fileType || 'text/plain';
    let fileSize = 0;
    let sourceUrl = input.sourceUrl?.trim();
    const metadata: Record<string, any> = {
      sourceType,
      associatedAgentIds: input.associatedAgentIds || [],
    };

    // 1. Parse content based on source type
    if (sourceType === 'document') {
      if (input.fileBuffer) {
        fileSize = input.fileBuffer.length;
        if (fileSize > MAX_FILE_SIZE_BYTES) {
          throw new Error(`File exceeds maximum allowed size of 10 MB. Current size: ${(fileSize / (1024 * 1024)).toFixed(2)} MB`);
        }

        const lowerName = fileName.toLowerCase();
        if (lowerName.endsWith('.pdf') || fileType === 'application/pdf') {
          fileType = 'application/pdf';
          contentText = this.extractTextFromPdfBuffer(input.fileBuffer);
        } else {
          contentText = input.fileBuffer.toString('utf8');
        }
      } else if (input.contentText) {
        contentText = input.contentText.trim();
        fileSize = Buffer.byteLength(contentText, 'utf8');
      } else {
        throw new Error('Either fileBuffer or contentText must be provided for document upload.');
      }

      if (!fileName) {
        fileName = `${title.toLowerCase().replace(/[^a-z0-9]/g, '_')}.txt`;
      }
    } else if (sourceType === 'url') {
      if (!sourceUrl) {
        throw new Error('Website URL is required for URL knowledge ingestion.');
      }
      const extracted = await this.extractTextFromUrl(sourceUrl);
      if (!title) title = extracted.title;
      contentText = extracted.text;
      fileName = sourceUrl;
      fileType = 'text/html';
      fileSize = Buffer.byteLength(contentText, 'utf8');
      metadata.sourceUrl = sourceUrl;
    } else if (sourceType === 'faq') {
      const faqs = input.faqs || [];
      if (!faqs || faqs.length === 0) {
        if (input.contentText) {
          contentText = input.contentText.trim();
        } else {
          throw new Error('At least one FAQ question and answer is required.');
        }
      } else {
        contentText = faqs
          .map((f, i) => `Q${i + 1}: ${f.question.trim()}\nA${i + 1}: ${f.answer.trim()}`)
          .join('\n\n');
        metadata.faqs = faqs;
      }
      fileName = 'faqs.json';
      fileType = 'application/json';
      fileSize = Buffer.byteLength(contentText, 'utf8');
    } else if (sourceType === 'policy') {
      contentText = (input.contentText || '').trim();
      if (!contentText) {
        throw new Error('Policy and business rule text cannot be empty.');
      }
      fileName = 'business_policies.txt';
      fileType = 'text/plain';
      fileSize = Buffer.byteLength(contentText, 'utf8');
    }

    if (!contentText || contentText.length < 5) {
      throw new Error('Content is too short or empty to be indexed.');
    }

    if (!title) {
      title = 'Untitled Knowledge Source';
    }

    // 2. Prevent Duplicate Source Ingestion
    const contentHash = this.computeContentHash(sourceUrl || contentText);
    metadata.contentHash = contentHash;

    const duplicateCheck = await db.query(
      `
    SELECT id, title, metadata
    FROM public.knowledge_documents
    WHERE organization_id = $1 
      AND (
        metadata->>'contentHash' = $2 
        OR (metadata->>'sourceUrl' IS NOT NULL AND metadata->>'sourceUrl' = $3)
      );
    `,
      [organizationId, contentHash, sourceUrl || '___NONE___']
    );

    if (duplicateCheck.rowCount && duplicateCheck.rowCount > 0) {
      const existing = duplicateCheck.rows[0];
      throw new Error(
        `Duplicate source detected: A document with identical content or URL already exists in your organization ("${existing.title}").`
      );
    }

    // 3. Insert into database with status = 'PROCESSING'
    const docId = `kdoc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const insertRes = await db.query(
      `
    INSERT INTO public.knowledge_documents (
      id,
      organization_id,
      title,
      file_name,
      file_type,
      file_size,
      status,
      content_text,
      metadata
    ) VALUES ($1, $2, $3, $4, $5, $6, 'PROCESSING', $7, $8)
    RETURNING *;
    `,
      [
        docId,
        organizationId,
        title,
        fileName,
        fileType,
        fileSize,
        contentText,
        JSON.stringify(metadata),
      ]
    );

    const document = insertRes.rows[0];

    // 4. Index chunks immediately in background or synchronous transactional block
    try {
      const chunkCount = await this.indexDocumentChunks(docId, organizationId, contentText, metadata);
      metadata.chunkCount = chunkCount;
      metadata.lastIndexedAt = new Date().toISOString();
      document.status = 'INDEXED';
      document.metadata = metadata;
    } catch (indexErr: any) {
      // Record indexing error on document
      await db.query(
        `
      UPDATE public.knowledge_documents
      SET status = 'FAILED', metadata = jsonb_set(metadata, '{error}', $2::jsonb)
      WHERE id = $1;
      `,
        [docId, JSON.stringify(indexErr.message)]
      );
      document.status = 'FAILED';
      document.metadata.error = indexErr.message;
      throw new Error(`Ingestion succeeded but indexing failed: ${indexErr.message}`);
    }

    // 5. Audit Log
    await auditService.logAudit({
      organizationId,
      userId: input.actorUserId && input.actorUserId !== 'system' ? input.actorUserId : null,
      action: 'KNOWLEDGE_DOCUMENT_CREATED',
      resourceType: 'KNOWLEDGE_DOCUMENT',
      resourceId: docId,
      details: {
        title,
        sourceType,
        fileType,
        fileSize,
        chunkCount: metadata.chunkCount,
      },
    });

    return document;
  }

  /**
   * Reprocesses an existing knowledge document.
   */
  async reprocessKnowledgeDocument(
    documentId: string,
    organizationId: string,
    actorUserId?: string
  ): Promise<KnowledgeDocument> {
    const docRes = await db.query(
      `SELECT * FROM public.knowledge_documents WHERE id = $1 AND organization_id = $2;`,
      [documentId, organizationId]
    );

    if (docRes.rowCount === 0) {
      throw new Error('Document not found in organization.');
    }

    const doc = docRes.rows[0];
    const metadata = doc.metadata || {};

    // Set status = 'PROCESSING'
    await db.query(
      `UPDATE public.knowledge_documents SET status = 'PROCESSING' WHERE id = $1;`,
      [documentId]
    );

    try {
      let textToProcess = doc.content_text;

      // If it's a URL source, re-fetch the latest live content
      if (metadata.sourceType === 'url' && metadata.sourceUrl) {
        const refreshed = await this.extractTextFromUrl(metadata.sourceUrl);
        textToProcess = refreshed.text;
        await db.query(
          `UPDATE public.knowledge_documents SET content_text = $1 WHERE id = $2;`,
          [textToProcess, documentId]
        );
      }

      const chunkCount = await this.indexDocumentChunks(documentId, organizationId, textToProcess, metadata);

      // Clear previous errors if any
      await db.query(
        `
      UPDATE public.knowledge_documents
      SET metadata = metadata - 'error'
      WHERE id = $1;
      `,
        [documentId]
      );

      await auditService.logAudit({
        organizationId,
        userId: actorUserId && actorUserId !== 'system' ? actorUserId : null,
        action: 'KNOWLEDGE_DOCUMENT_REPROCESSED',
        resourceType: 'KNOWLEDGE_DOCUMENT',
        resourceId: documentId,
        details: { title: doc.title, chunkCount },
      });

      const updatedRes = await db.query(
        `SELECT * FROM public.knowledge_documents WHERE id = $1;`,
        [documentId]
      );
      return updatedRes.rows[0];
    } catch (err: any) {
      await db.query(
        `
      UPDATE public.knowledge_documents
      SET status = 'FAILED', metadata = jsonb_set(metadata, '{error}', $2::jsonb)
      WHERE id = $1;
      `,
        [documentId, JSON.stringify(err.message)]
      );
      throw new Error(`Reprocessing failed: ${err.message}`);
    }
  }

  /**
   * Updates an existing knowledge document's title, content, or metadata.
   */
  async updateKnowledgeDocument(
    documentId: string,
    organizationId: string,
    updates: {
      title?: string;
      contentText?: string;
      associatedAgentIds?: string[];
      faqs?: Array<{ question: string; answer: string }>;
    },
    actorUserId?: string
  ): Promise<KnowledgeDocument> {
    const docRes = await db.query(
      `SELECT * FROM public.knowledge_documents WHERE id = $1 AND organization_id = $2;`,
      [documentId, organizationId]
    );

    if (docRes.rowCount === 0) {
      throw new Error('Document not found in organization.');
    }

    const doc = docRes.rows[0];
    const metadata = doc.metadata || {};

    const newTitle = updates.title !== undefined ? updates.title.trim() : doc.title;
    let newContent = updates.contentText !== undefined ? updates.contentText.trim() : doc.content_text;

    if (updates.faqs) {
      metadata.faqs = updates.faqs;
      newContent = updates.faqs
        .map((f, i) => `Q${i + 1}: ${f.question.trim()}\nA${i + 1}: ${f.answer.trim()}`)
        .join('\n\n');
    }

    if (updates.associatedAgentIds !== undefined) {
      metadata.associatedAgentIds = updates.associatedAgentIds;
    }

    // Update document
    await db.query(
      `
    UPDATE public.knowledge_documents
    SET 
      title = $1,
      content_text = $2,
      file_size = $3,
      metadata = $4,
      updated_at = timezone('utc', now())
    WHERE id = $5 AND organization_id = $6;
    `,
      [
        newTitle,
        newContent,
        Buffer.byteLength(newContent, 'utf8'),
        JSON.stringify(metadata),
        documentId,
        organizationId,
      ]
    );

    // Re-index chunks if content changed
    if (newContent !== doc.content_text) {
      await this.indexDocumentChunks(documentId, organizationId, newContent, metadata);
    }

    await auditService.logAudit({
      organizationId,
      userId: actorUserId && actorUserId !== 'system' ? actorUserId : null,
      action: 'KNOWLEDGE_DOCUMENT_UPDATED',
      resourceType: 'KNOWLEDGE_DOCUMENT',
      resourceId: documentId,
      details: { title: newTitle },
    });

    const updatedRes = await db.query(
      `SELECT * FROM public.knowledge_documents WHERE id = $1;`,
      [documentId]
    );
    return updatedRes.rows[0];
  }

  /**
   * Deletes a document and its associated chunks from PostgreSQL.
   */
  async deleteKnowledgeDocument(
    documentId: string,
    organizationId: string,
    actorUserId?: string
  ): Promise<boolean> {
    const docRes = await db.query(
      `SELECT title FROM public.knowledge_documents WHERE id = $1 AND organization_id = $2;`,
      [documentId, organizationId]
    );

    if (docRes.rowCount === 0) {
      throw new Error('Document not found in organization.');
    }

    const docTitle = docRes.rows[0].title;

    await db.transaction(async (client) => {
      // Explicit chunk cleanup (also backed by ON DELETE CASCADE)
      await client.query(
        `DELETE FROM public.knowledge_chunks WHERE document_id = $1 AND organization_id = $2;`,
        [documentId, organizationId]
      );

      await client.query(
        `DELETE FROM public.knowledge_documents WHERE id = $1 AND organization_id = $2;`,
        [documentId, organizationId]
      );
    });

    await auditService.logAudit({
      organizationId,
      userId: actorUserId && actorUserId !== 'system' ? actorUserId : null,
      action: 'KNOWLEDGE_DOCUMENT_DELETED',
      resourceType: 'KNOWLEDGE_DOCUMENT',
      resourceId: documentId,
      details: { title: docTitle },
    });

    return true;
  }

  /**
   * Searches and retrieves knowledge chunks strictly within the tenant boundary.
   */
  async searchKnowledgeChunks(options: {
    organizationId: string;
    query: string;
    agentId?: string;
    limit?: number;
  }): Promise<Array<{
    chunkId: string;
    documentId: string;
    documentTitle: string;
    chunkText: string;
    score: number;
    sourceType: string;
  }>> {
    const { organizationId, query: searchQuery, agentId, limit = 5 } = options;
    const cleanQuery = searchQuery.trim().toLowerCase();
    if (!cleanQuery) return [];

    // Query terms
    const terms = cleanQuery.split(/\s+/).filter((t) => t.length > 2);
    if (terms.length === 0) return [];

    // If agentId specified, fetch agent's configured knowledgeDocIds as well
    let agentConfigDocIds: string[] = [];
    if (agentId) {
      try {
        const agentRes = await db.query(
          `SELECT canonical_config FROM public.agents WHERE id = $1 AND organization_id = $2`,
          [agentId, organizationId]
        );
        if (agentRes.rowCount && agentRes.rowCount > 0) {
          const cfg = agentRes.rows[0].canonical_config || {};
          if (Array.isArray(cfg.knowledgeDocIds)) {
            agentConfigDocIds = cfg.knowledgeDocIds;
          }
        }
      } catch (err) {
        console.warn('[searchKnowledgeChunks] Failed to query agent canonical_config:', err);
      }
    }

    // Fetch candidate chunks within tenant boundary
    const chunksRes = await db.query(
      `
    SELECT 
      c.id AS chunk_id,
      c.document_id,
      c.chunk_text,
      d.title AS doc_title,
      d.status AS doc_status,
      d.metadata AS doc_metadata
    FROM public.knowledge_chunks c
    JOIN public.knowledge_documents d ON c.document_id = d.id
    WHERE c.organization_id = $1
      AND d.status = 'INDEXED';
    `,
      [organizationId]
    );

    const results: Array<{
      chunkId: string;
      documentId: string;
      documentTitle: string;
      chunkText: string;
      score: number;
      sourceType: string;
    }> = [];

    for (const row of chunksRes.rows) {
      const docMeta = row.doc_metadata || {};

      // If agentId specified, verify association via metadata or agent config
      if (agentId) {
        const docAgentIds: string[] = Array.isArray(docMeta.associatedAgentIds) ? docMeta.associatedAgentIds : [];
        const isAssociatedViaDoc = docAgentIds.includes(agentId);
        const isAssociatedViaAgentConfig = agentConfigDocIds.includes(row.document_id);

        // If document has explicit agent restrictions or agent has explicit doc list
        if (!isAssociatedViaDoc && !isAssociatedViaAgentConfig && (docAgentIds.length > 0 || agentConfigDocIds.length > 0)) {
          continue; // Skip chunk not associated with this agent
        }
      }

      const textLower = row.chunk_text.toLowerCase();
      const titleLower = (row.doc_title || '').toLowerCase();

      // Scoring algorithm
      let matches = 0;
      for (const term of terms) {
        if (textLower.includes(term)) matches += 2;
        if (titleLower.includes(term)) matches += 3;
      }

      if (matches > 0) {
        const score = Math.min(100, Math.round((matches / (terms.length * 2)) * 100));
        results.push({
          chunkId: row.chunk_id,
          documentId: row.document_id,
          documentTitle: row.doc_title,
          chunkText: row.chunk_text,
          score,
          sourceType: docMeta.sourceType || 'document',
        });
      }
    }

    // Sort by score descending and return top matches
    return results.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

export const knowledgeService = new KnowledgeService();
