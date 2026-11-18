import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { aiManagerService } from '@/lib/services/aiManagerService';
import { logServerError } from '@/lib/utils/structuredLogger';

export async function POST(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_VIEW);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const body = await req.json();
    const { message, conversationId, disableFallback } = body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json(
        {
          success: false,
          engine: null,
          error: {
            code: 'INVALID_INPUT',
            message: 'Message parameter is required and cannot be empty.',
          },
        },
        { status: 400 }
      );
    }

    const response = await aiManagerService.processMessage({
      organizationId: auth.organization.id,
      userId: auth.user.id,
      message: message.trim(),
      conversationId: conversationId || undefined,
      userRole: auth.membership.role,
      disableFallback: Boolean(disableFallback),
    });

    return NextResponse.json(response);
  } catch (err: any) {
    const correlationId = logServerError(
      {
        route: '/api/ai-manager/chat',
        method: req.method,
        category: 'AI_MANAGER',
        errorCode: 'AI_MANAGER_UNAVAILABLE',
        message: err.message || 'AI Manager processing failed',
        organizationId: auth.organization.id,
        userId: auth.user.id,
      },
      err
    );

    return NextResponse.json(
      {
        success: false,
        engine: null,
        error: {
          code: 'AI_MANAGER_UNAVAILABLE',
          message: err.message,
        },
        correlationId,
      },
      { status: 500 }
    );
  }
}
