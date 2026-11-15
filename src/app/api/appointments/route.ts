import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);

    const res = await db.query(
      `SELECT a.*, l.full_name as lead_full_name, l.phone_e164 as lead_phone
       FROM public.appointments a
       LEFT JOIN public.leads l ON a.lead_id = l.id
       WHERE a.organization_id = $1
       ORDER BY a.start_time ASC`,
      [session.organizationId]
    );

    return NextResponse.json({
      success: true,
      appointments: res.rows,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch appointments' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const body = await request.json().catch(() => ({}));
    const {
      title,
      description,
      startTime,
      endTime,
      attendeeName,
      attendeeEmail,
      attendeePhone,
      meetingLink,
      leadId,
      callRecordId,
    } = body;

    if (!title || !startTime || !endTime) {
      return NextResponse.json(
        { error: 'title, startTime, and endTime are required' },
        { status: 400 }
      );
    }

    const res = await db.query(
      `INSERT INTO public.appointments (
         organization_id, lead_id, call_record_id, title, description,
         start_time, end_time, status, meeting_link, attendee_name,
         attendee_email, attendee_phone
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'SCHEDULED', $8, $9, $10, $11)
       RETURNING *`,
      [
        session.organizationId,
        leadId || null,
        callRecordId || null,
        title.trim(),
        description || null,
        startTime,
        endTime,
        meetingLink || 'https://meet.google.com/demo-slot',
        attendeeName || null,
        attendeeEmail || null,
        attendeePhone || null,
      ]
    );

    return NextResponse.json({
      success: true,
      appointment: res.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create appointment' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const body = await request.json().catch(() => ({}));
    const { id, status, startTime, endTime, meetingLink } = body;

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    const updates: string[] = [];
    const values: any[] = [];

    if (status !== undefined) {
      values.push(status);
      updates.push(`status = $${values.length}`);
    }
    if (startTime !== undefined) {
      values.push(startTime);
      updates.push(`start_time = $${values.length}`);
    }
    if (endTime !== undefined) {
      values.push(endTime);
      updates.push(`end_time = $${values.length}`);
    }
    if (meetingLink !== undefined) {
      values.push(meetingLink);
      updates.push(`meeting_link = $${values.length}`);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    values.push(id, session.organizationId);
    const res = await db.query(
      `UPDATE public.appointments
       SET ${updates.join(', ')}, updated_at = NOW()
       WHERE id = $${values.length - 1} AND organization_id = $${values.length}
       RETURNING *`,
      values
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      appointment: res.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update appointment' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'id parameter is required' }, { status: 400 });
    }

    const res = await db.query(
      `DELETE FROM public.appointments WHERE id = $1 AND organization_id = $2 RETURNING id`,
      [id, session.organizationId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Appointment deleted' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete appointment' },
      { status: 500 }
    );
  }
}
