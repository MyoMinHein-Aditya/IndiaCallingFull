import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { aiManagerService } from '@/lib/services/aiManagerService';
import { db } from '@/lib/db/db';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_VIEW);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get('conversationId') || undefined;

    const data = await aiManagerService.getHistory({
      organizationId: auth.organization.id,
      userId: auth.user.id,
      conversationId,
    });

    return NextResponse.json({
      success: true,
      ...data,
    });
  } catch (err: any) {
    const correlationId = structuredLogger.logServerError(
      {
        route: '/api/ai-manager/history',
        method: req.method,
        category: 'AI_MANAGER',
        errorCode: 'AI_HISTORY_ERROR',
        message: err.message || 'Failed to fetch AI history',
        organizationId: auth.organization.id,
        userId: auth.user.id,
      },
      err
    );

    return NextResponse.json(
      { error: 'Failed to fetch conversation history', message: err.message, correlationId },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_VIEW);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get('conversationId');

    if (conversationId) {
      await db.query(
        `DELETE FROM public.ai_conversations WHERE id = $1 AND organization_id = $2;`,
        [conversationId, auth.organization.id]
      );
    } else {
      await db.query(
        `DELETE FROM public.ai_conversations WHERE organization_id = $1 AND user_id = $2;`,
        [auth.organization.id, auth.user.id]
      );
    }

    return NextResponse.json({ success: true, message: 'Conversation history cleared.' });
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Failed to clear conversation history', message: err.message },
      { status: 500 }
    );
  }
}
