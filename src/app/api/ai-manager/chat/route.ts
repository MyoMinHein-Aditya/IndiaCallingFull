import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { aiManagerService } from '@/lib/services/aiManagerService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

// In-flight request deduplication map to prevent double-clicks & rapid repeats
declare global {
  // eslint-disable-next-line no-var
  var __aiManagerInFlight: Map<string, Promise<any>> | undefined;
}

const inFlightRequests = global.__aiManagerInFlight || new Map<string, Promise<any>>();
global.__aiManagerInFlight = inFlightRequests;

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

    const cleanMsg = message.trim();
    const dedupKey = `${auth.organization.id}:${auth.user.id}:${cleanMsg.toLowerCase()}`;

    // Deduplicate in-flight requests for the exact same message
    if (inFlightRequests.has(dedupKey)) {
      console.log(`[AiManager Chat] In-flight deduplication hit for key: ${dedupKey}`);
      const existingPromise = inFlightRequests.get(dedupKey)!;
      const response = await existingPromise;
      return NextResponse.json(response);
    }

    const processPromise = aiManagerService.processMessage({
      organizationId: auth.organization.id,
      userId: auth.user.id,
      message: cleanMsg,
      conversationId: conversationId || undefined,
      userRole: auth.membership.role,
      disableFallback: Boolean(disableFallback),
    });

    inFlightRequests.set(dedupKey, processPromise);

    try {
      const response = await processPromise;
      return NextResponse.json(response);
    } finally {
      inFlightRequests.delete(dedupKey);
    }
  } catch (err: any) {
    const correlationId = structuredLogger.logServerError(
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
