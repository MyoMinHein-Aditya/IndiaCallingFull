import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { knowledgeService } from '@/lib/services/knowledgeService';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.KNOWLEDGE_VIEW);
    const body = await request.json().catch(() => ({}));
    const { query, agentId, limit = 5 } = body;

    if (!query || typeof query !== 'string' || !query.trim()) {
      return NextResponse.json({ error: 'Search query is required.' }, { status: 400 });
    }

    const results = await knowledgeService.searchKnowledgeChunks({
      organizationId: session.organizationId,
      query: query.trim(),
      agentId,
      limit: Number(limit) || 5,
    });

    return NextResponse.json({
      success: true,
      query: query.trim(),
      results,
      chunks: results,
      count: results.length,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = error.statusCode || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to search knowledge base' },
      { status }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.KNOWLEDGE_VIEW);
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query') || '';
    const agentId = searchParams.get('agentId') || undefined;
    const limit = Number(searchParams.get('limit')) || 5;

    if (!query.trim()) {
      return NextResponse.json({ error: 'query parameter is required.' }, { status: 400 });
    }

    const results = await knowledgeService.searchKnowledgeChunks({
      organizationId: session.organizationId,
      query: query.trim(),
      agentId,
      limit,
    });

    return NextResponse.json({
      success: true,
      query: query.trim(),
      results,
      chunks: results,
      count: results.length,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = error.statusCode || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to search knowledge base' },
      { status }
    );
  }
}
