import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { appointmentService } from '@/lib/services/appointmentService';
import { INDIAN_PUBLIC_HOLIDAYS } from '@/lib/services/indianCalendarService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const settings = await appointmentService.getCalendarSettings(session.organizationId);

    return NextResponse.json({
      success: true,
      settings,
      standardIndianHolidays: INDIAN_PUBLIC_HOLIDAYS,
    });
  } catch (error: any) {
    const statusCode = error.name === 'AuthenticationError' ? 401 : 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch calendar settings' },
      { status: statusCode }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const body = await request.json().catch(() => ({}));

    const updated = await appointmentService.updateCalendarSettings(session.organizationId, body);

    return NextResponse.json({
      success: true,
      message: 'Calendar settings updated successfully',
      settings: updated,
    });
  } catch (error: any) {
    const statusCode = error.name === 'AuthenticationError' ? 401 : 500;
    return NextResponse.json(
      { error: error.message || 'Failed to update calendar settings' },
      { status: statusCode }
    );
  }
}
