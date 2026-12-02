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
    const body = await request.json().catch(() => ({}));
    const { newStartTime, newEndTime, reason } = body;

    if (!newStartTime) {
      return NextResponse.json({ error: 'newStartTime is required' }, { status: 400 });
    }

    const appointment = await appointmentService.rescheduleAppointment({
      id,
      organizationId: session.organizationId,
      newStartTime,
      newEndTime,
      reason,
      actorUserId: session.userId,
    });

    return NextResponse.json({
      success: true,
      message: 'Appointment rescheduled successfully',
      appointment,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isConflict =
      error.message?.includes('conflict') ||
      error.message?.includes('outside business working hours') ||
      error.message?.includes('closed') ||
      error.message?.includes('unavailable');

    const isNotFound = error.message?.includes('not found');
    const statusCode = error.name === 'AuthenticationError' ? 401 : isNotFound ? 404 : isConflict ? 409 : 400;

    return NextResponse.json(
      { error: error.message || 'Failed to reschedule appointment' },
      { status: statusCode }
    );
  }
}
