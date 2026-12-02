import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
import { MAX_FILE_SIZE_BYTES, KnowledgeSourceType, knowledgeService } from '@/lib/services/knowledgeService';
import { db } from '@/lib/db/db';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.KNOWLEDGE_VIEW);
    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get('agentId');
    const status = searchParams.get('status');
    const countOnly = searchParams.get('countOnly') === 'true';

    if (countOnly) {
      const cRes = await db.query(
        `SELECT COUNT(*)::int AS count FROM public.knowledge_documents WHERE organization_id = $1`,
        [session.organizationId]
      );
      const count = cRes.rows[0]?.count ?? 0;
      return NextResponse.json({
        success: true,
        count,
        total: count,
        documents: new Array(count),
      });
    }

    let sql = `
      SELECT 
        d.id,
        d.organization_id,
        d.title,
        d.file_name,
        d.file_type,
        d.file_size,
        d.status,
        d.content_text,
        d.metadata,
        d.created_at,
        d.updated_at,
        COALESCE((SELECT COUNT(*)::int FROM public.knowledge_chunks c WHERE c.document_id = d.id), 0) AS chunk_count
      FROM public.knowledge_documents d
      WHERE d.organization_id = $1
    `;
    const params: any[] = [session.organizationId];

    if (status) {
      params.push(status);
      sql += ` AND d.status = $${params.length}`;
    }

    sql += ` ORDER BY d.created_at DESC;`;

    const res = await db.query(sql, params);
    let documents = res.rows;

    // Filter by agent association if requested
    if (agentId) {
      let agentDocIds: string[] = [];
      try {
        const agentRes = await db.query(
          `SELECT canonical_config FROM public.agents WHERE id = $1 AND organization_id = $2`,
          [agentId, session.organizationId]
        );
        if (agentRes.rowCount && agentRes.rowCount > 0) {
          const cfg = agentRes.rows[0].canonical_config || {};
          if (Array.isArray(cfg.knowledgeDocIds)) {
            agentDocIds = cfg.knowledgeDocIds;
          }
        }
      } catch (err) {
        console.warn('[GET /api/knowledge] Agent lookup error:', err);
      }

      documents = documents.filter((doc) => {
        const meta = doc.metadata || {};
        const agentIds: string[] = meta.associatedAgentIds || [];
        return agentIds.includes(agentId) || agentDocIds.includes(doc.id);
      });
    }

    return NextResponse.json({
      success: true,
      documents,
      totalCount: documents.length,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = error.statusCode || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch knowledge documents' },
      { status }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.KNOWLEDGE_MANAGE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges to manage knowledge base.' }, { status: 403 });
    }

    const contentType = request.headers.get('content-type') || '';

    // Check if multipart form data (File Upload)
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File | null;
      const title = (formData.get('title') as string) || '';
      const associatedAgentIdsRaw = formData.get('associatedAgentIds') as string | null;

      let associatedAgentIds: string[] = [];
      if (associatedAgentIdsRaw) {
        try {
          associatedAgentIds = JSON.parse(associatedAgentIdsRaw);
        } catch {
          associatedAgentIds = associatedAgentIdsRaw.split(',').map((s) => s.trim()).filter(Boolean);
        }
      }

      if (!file) {
        return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 });
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: `File exceeds maximum allowed size of 10 MB. Current size: ${(file.size / (1024 * 1024)).toFixed(2)} MB.` },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const fileBuffer = Buffer.from(arrayBuffer);

      const doc = await knowledgeService.ingestKnowledgeDocument({
        organizationId: session.organizationId,
        title: title || file.name,
        sourceType: 'document',
        fileBuffer,
        fileName: file.name,
        fileType: file.type || 'application/octet-stream',
        associatedAgentIds,
        actorUserId: session.userId,
      });

      return NextResponse.json({
        success: true,
        message: 'File document ingested and indexed successfully.',
        document: doc,
      });
    }

    // Otherwise JSON payload (URL, FAQ, Policy, or Direct Text)
    const body = await request.json().catch(() => ({}));
    const {
      title,
      sourceType = 'document',
      contentText,
      sourceUrl,
      faqs,
      associatedAgentIds = [],
    } = body;

    if (!title && !sourceUrl) {
      return NextResponse.json({ error: 'Document title or source URL is required.' }, { status: 400 });
    }

    const doc = await knowledgeService.ingestKnowledgeDocument({
      organizationId: session.organizationId,
      title: title || '',
      sourceType: sourceType as KnowledgeSourceType,
      contentText,
      sourceUrl,
      faqs,
      associatedAgentIds,
      actorUserId: session.userId,
    });

    return NextResponse.json({
      success: true,
      message: 'Knowledge source ingested and indexed successfully.',
      document: doc,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    console.error('Knowledge ingestion error:', error);
    const isDuplicate = error.message && error.message.toLowerCase().includes('duplicate');
    const status = isDuplicate ? 409 : (error.statusCode || 500);

    return NextResponse.json(
      { error: error.message || 'Failed to ingest knowledge source' },
      { status }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.KNOWLEDGE_MANAGE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { id, title, contentText, associatedAgentIds, faqs } = body;

    if (!id) {
      return NextResponse.json({ error: 'Document id is required.' }, { status: 400 });
    }

    const updated = await knowledgeService.updateKnowledgeDocument(
      id,
      session.organizationId,
      { title, contentText, associatedAgentIds, faqs },
      session.userId
    );

    return NextResponse.json({
      success: true,
      message: 'Knowledge document updated and re-indexed.',
      document: updated,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = error.statusCode || (error.message.includes('not found') ? 404 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to update knowledge document' },
      { status }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.KNOWLEDGE_MANAGE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'id parameter is required.' }, { status: 400 });
    }

    await knowledgeService.deleteKnowledgeDocument(id, session.organizationId, session.userId);

    return NextResponse.json({
      success: true,
      message: 'Knowledge document and all associated indexed chunks permanently deleted.',
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = error.statusCode || (error.message.includes('not found') ? 404 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to delete knowledge document' },
      { status }
    );
  }
}
