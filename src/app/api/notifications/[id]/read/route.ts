import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { notificationService } from '@/lib/services/notificationService';

async function handleMarkRead(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id } = await params;

    const notification = await notificationService.markAsRead(
      id,
      session.organizationId,
      session.userId
    );

    if (!notification) {
      return NextResponse.json(
        { error: 'Notification not found or access denied' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      notification,
    });
  } catch (err: any) {
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Mark notification read error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to update notification' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleMarkRead(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleMarkRead(request, context);
}
