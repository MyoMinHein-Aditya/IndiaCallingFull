import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);

    const res = await db.query(
      `SELECT id, title, file_name, file_type, file_size, status,
              content_text, metadata, created_at, updated_at
       FROM public.knowledge_documents
       WHERE organization_id = $1
       ORDER BY created_at DESC`,
      [session.organizationId]
    );

    return NextResponse.json({
      success: true,
      documents: res.rows,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch knowledge documents' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!hasPermission(session.role, PERMISSIONS.KNOWLEDGE_MANAGE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { title, fileName, fileType = 'text/plain', contentText, metadata = {} } = body;

    if (!title || !contentText) {
      return NextResponse.json(
        { error: 'Document title and content text are required' },
        { status: 400 }
      );
    }

    const res = await db.query(
      `INSERT INTO public.knowledge_documents (
         organization_id, title, file_name, file_type, file_size,
         status, content_text, metadata
       ) VALUES ($1, $2, $3, $4, $5, 'INDEXED', $6, $7)
       RETURNING *`,
      [
        session.organizationId,
        title.trim(),
        fileName || `${title.replace(/\s+/g, '_').toLowerCase()}.txt`,
        fileType,
        Buffer.byteLength(contentText, 'utf8'),
        contentText,
        JSON.stringify(metadata),
      ]
    );

    return NextResponse.json({
      success: true,
      document: res.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create knowledge document' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'id parameter is required' }, { status: 400 });
    }

    const res = await db.query(
      `DELETE FROM public.knowledge_documents WHERE id = $1 AND organization_id = $2 RETURNING id`,
      [id, session.organizationId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Document deleted' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete knowledge document' },
      { status: 500 }
    );
  }
}
