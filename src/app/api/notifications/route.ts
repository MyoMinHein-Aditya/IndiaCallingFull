import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { notificationService, NotificationCategory } from '@/lib/services/notificationService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const { searchParams } = new URL(request.url);

    const isReadParam = searchParams.get('isRead');
    const isRead = isReadParam !== null ? isReadParam === 'true' : undefined;
    const category = (searchParams.get('category') as NotificationCategory) || undefined;
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    const result = await notificationService.listNotifications({
      organizationId: session.organizationId,
      userId: session.userId,
      isRead,
      category,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('List notifications error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to list notifications' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSession(request);
    let category: NotificationCategory | undefined = undefined;

    try {
      const body = await request.json();
      if (body.category) {
        category = body.category as NotificationCategory;
      }
    } catch {
      // Body may be empty if marking all read across all categories
    }

    const updatedCount = await notificationService.markAllAsRead(
      session.organizationId,
      session.userId,
      category
    );

    return NextResponse.json({
      success: true,
      message: `Marked ${updatedCount} notifications as read`,
      updatedCount,
    });
  } catch (err: any) {
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Mark all notifications read error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to mark notifications as read' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return PATCH(request);
}
