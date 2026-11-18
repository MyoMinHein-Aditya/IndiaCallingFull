import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { notificationService } from '@/lib/services/notificationService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const unreadCount = await notificationService.getUnreadCount(
      session.organizationId,
      session.userId
    );

    return NextResponse.json({
      success: true,
      unreadCount,
    });
  } catch (err: any) {
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Get unread count error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to fetch unread notification count' },
      { status: 500 }
    );
  }
}
