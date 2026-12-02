import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { appointmentService } from '@/lib/services/appointmentService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const { id } = await params;

    const result = await appointmentService.syncGoogleCalendar(id, session.organizationId);

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          synced: false,
          status: result.status,
          error: result.error || 'Failed to synchronize with Google Calendar',
        },
        { status: result.status === 'NOT_CONNECTED' ? 501 : result.error?.includes('not found') ? 404 : 400 }
      );
    }

    return NextResponse.json({
      success: true,
      synced: true,
      message: 'Appointment synced with Google Calendar',
      calendarEventId: result.calendarEventId,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.name === 'AuthenticationError' ? 401 : 500;
    return NextResponse.json(
      { error: error.message || 'Internal error syncing calendar' },
      { status: statusCode }
    );
  }
}
