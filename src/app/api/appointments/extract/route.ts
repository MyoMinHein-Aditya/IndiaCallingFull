import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { appointmentService } from '@/lib/services/appointmentService';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const body = await request.json().catch(() => ({}));
    const { agentId, callRecordId, leadId, extractedData } = body;

    if (!agentId) {
      return NextResponse.json({ error: 'agentId is required' }, { status: 400 });
    }
    if (!extractedData || typeof extractedData !== 'object') {
      return NextResponse.json({ error: 'extractedData object is required' }, { status: 400 });
    }

    const appointment = await appointmentService.createFromAgentExtraction({
      organizationId: session.organizationId,
      agentId,
      callRecordId,
      leadId,
      extractedData,
    });

    return NextResponse.json({
      success: true,
      message: 'Appointment successfully created from authorized agent extraction',
      appointment,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isConflict =
      error.message?.includes('conflict') ||
      error.message?.includes('Duplicate') ||
      error.message?.includes('outside business working hours') ||
      error.message?.includes('closed') ||
      error.message?.includes('unavailable');

    const isBadRequest =
      error.message?.includes('required') ||
      error.message?.includes('Invalid') ||
      error.message?.includes('must be in the future') ||
      error.message?.includes('missing');

    const statusCode = error.name === 'AuthenticationError' ? 401 : isConflict ? 409 : isBadRequest ? 400 : 500;
    return NextResponse.json(
      { error: error.message || 'Failed to create appointment from agent extraction' },
      { status: statusCode }
    );
  }
}
