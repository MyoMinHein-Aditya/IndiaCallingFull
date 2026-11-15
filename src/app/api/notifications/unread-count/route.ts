import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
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
    if (err.message?.includes('Unauthorized') || err.message?.includes('session')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('Get unread count error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to fetch unread notification count' },
      { status: 500 }
    );
  }
}
