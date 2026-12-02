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
    const { reason } = body;

    const appointment = await appointmentService.cancelAppointment({
      id,
      organizationId: session.organizationId,
      reason,
      actorUserId: session.userId,
    });

    return NextResponse.json({
      success: true,
      message: 'Appointment cancelled successfully',
      appointment,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    const statusCode = error.name === 'AuthenticationError' ? 401 : isNotFound ? 404 : 500;

    return NextResponse.json(
      { error: error.message || 'Failed to cancel appointment' },
      { status: statusCode }
    );
  }
}
