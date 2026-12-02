import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { db } from '@/lib/db/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.RECORDING_VIEW);
    const { id: callId } = await params;

    // 1. Organization-scoped database query to enforce tenant isolation
    const callRes = await db.query(
      `SELECT id, organization_id, recording_url, recipient_phone, status, duration_seconds
       FROM public.call_records
       WHERE id = $1 AND organization_id = $2`,
      [callId, session.organizationId]
    );

    if (callRes.rowCount === 0) {
      return NextResponse.json(
        { error: 'Call record not found or unauthorized' },
        { status: 404 }
      );
    }

    const call = callRes.rows[0];

    if (!call.recording_url) {
      return NextResponse.json(
        { error: 'Recording is not available or is still being processed by the voice provider' },
        { status: 404 }
      );
    }

    // 2. Safely return recording access URL and metadata to authenticated authorized client
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode');

    // If client requested direct redirect
    if (mode === 'stream' || mode === 'play') {
      return NextResponse.redirect(call.recording_url);
    }

    return NextResponse.json({
      success: true,
      callId: call.id,
      recordingUrl: call.recording_url,
      durationSeconds: call.duration_seconds,
      status: call.status,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.name === 'AuthenticationError' ? 401 : 500;
    return NextResponse.json(
      { error: error.message || 'Failed to retrieve recording' },
      { status: statusCode }
    );
  }
}
