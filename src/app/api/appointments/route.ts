import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { appointmentService } from '@/lib/services/appointmentService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const { searchParams } = new URL(request.url);

    const filter = (searchParams.get('filter') || 'all') as 'all' | 'upcoming' | 'today' | 'past' | 'calendar';
    const status = searchParams.get('status') || undefined;
    const leadId = searchParams.get('leadId') || undefined;
    const agentId = searchParams.get('agentId') || undefined;
    const callRecordId = searchParams.get('callRecordId') || undefined;
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;
    const search = searchParams.get('search') || undefined;
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);

    const result = await appointmentService.listAppointments({
      organizationId: session.organizationId,
      filter,
      status,
      leadId,
      agentId,
      callRecordId,
      startDate,
      endDate,
      search,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      total: result.total,
      appointments: result.appointments,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: request.nextUrl?.pathname || '/api/appointments',
        method: request.method,
        category: 'DATABASE',
        errorCode: 'FETCH_APPOINTMENTS_ERROR',
        message: error.message || 'Failed to fetch appointments',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to fetch appointments', correlationId },
      { status: statusCode }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const body = await request.json().catch(() => ({}));
    const {
      title,
      description,
      startTime,
      endTime,
      timezone,
      durationMinutes,
      attendeeName,
      attendeeEmail,
      attendeePhone,
      meetingLink,
      leadId,
      callRecordId,
      agentId,
      campaignId,
      salespersonId,
      appointmentType,
      location,
      status,
    } = body;

    const appointment = await appointmentService.createAppointment({
      organizationId: session.organizationId,
      title,
      description,
      startTime,
      endTime,
      timezone,
      durationMinutes,
      attendeeName,
      attendeeEmail,
      attendeePhone,
      meetingLink,
      leadId,
      callRecordId,
      agentId,
      campaignId,
      salespersonId,
      appointmentType,
      location,
      status,
    });

    return NextResponse.json({
      success: true,
      appointment,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isClientError =
      error.message?.includes('required') ||
      error.message?.includes('Invalid') ||
      error.message?.includes('conflict') ||
      error.message?.includes('Duplicate') ||
      error.message?.includes('outside business working hours') ||
      error.message?.includes('closed') ||
      error.message?.includes('blocked') ||
      error.message?.includes('non-working') ||
      error.message?.includes('unauthorized') ||
      error.message?.includes('not found');

    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : isClientError ? 400 : 500);
    const correlationId = structuredLogger.logServerError(
      {
        route: request.nextUrl?.pathname || '/api/appointments',
        method: request.method,
        category: 'DATABASE',
        errorCode: isClientError ? 'APPOINTMENT_VALIDATION_ERROR' : 'CREATE_APPOINTMENT_ERROR',
        message: error.message || 'Failed to create appointment',
      },
      error
    );
    return NextResponse.json(
      { error: error.message || 'Failed to create appointment', correlationId },
      { status: statusCode }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const body = await request.json().catch(() => ({}));
    const { id, status, startTime, endTime, reason } = body;

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    let appointment;
    if (startTime) {
      // Reschedule flow
      appointment = await appointmentService.rescheduleAppointment({
        id,
        organizationId: session.organizationId,
        newStartTime: startTime,
        newEndTime: endTime,
        reason,
        actorUserId: session.userId,
      });
    } else if (status) {
      if (status === 'CANCELLED') {
        appointment = await appointmentService.cancelAppointment({
          id,
          organizationId: session.organizationId,
          reason,
          actorUserId: session.userId,
        });
      } else {
        appointment = await appointmentService.updateStatus({
          id,
          organizationId: session.organizationId,
          status,
        });
      }
    } else {
      return NextResponse.json({ error: 'No actionable fields provided to update' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      appointment,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isConflict = error.message?.includes('conflict') || error.message?.includes('outside business working hours') || error.message?.includes('closed');
    const isNotFound = error.message?.includes('not found');
    const statusCode = error.name === 'AuthenticationError' ? 401 : isNotFound ? 404 : isConflict ? 409 : 400;
    return NextResponse.json(
      { error: error.message || 'Failed to update appointment' },
      { status: statusCode }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const reason = searchParams.get('reason') || undefined;

    if (!id) {
      return NextResponse.json({ error: 'id parameter is required' }, { status: 400 });
    }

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
    const statusCode = error.name === 'AuthenticationError' ? 401 : error.message?.includes('not found') ? 404 : 500;
    return NextResponse.json(
      { error: error.message || 'Failed to cancel appointment' },
      { status: statusCode }
    );
  }
}
