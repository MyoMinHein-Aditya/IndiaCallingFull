import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
import { knowledgeService } from '@/lib/services/knowledgeService';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.KNOWLEDGE_MANAGE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient privileges.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { documentId } = body;

    if (!documentId) {
      return NextResponse.json({ error: 'documentId is required.' }, { status: 400 });
    }

    const document = await knowledgeService.reprocessKnowledgeDocument(documentId, session.organizationId, session.userId);

    return NextResponse.json({
      success: true,
      message: 'Knowledge document reprocessed and chunks re-indexed.',
      document,
    });
  } catch (error: any) {
    const status = error.statusCode || (error.message.includes('not found') ? 404 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to reprocess knowledge document' },
      { status }
    );
  }
}
