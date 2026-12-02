import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.RECORDING_VIEW);
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);

    const res = await db.query(
      `SELECT cr.id, cr.start_time, cr.duration_seconds, cr.billable_amount_inr,
              cr.recipient_phone, cr.recording_url, cr.status,
              cr.qualification_status, cr.sentiment,
              a.name as agent_name, l.full_name as lead_name
       FROM public.call_records cr
       LEFT JOIN public.agents a ON cr.agent_id = a.id
       LEFT JOIN public.leads l ON cr.lead_id = l.id
       WHERE cr.organization_id = $1 AND cr.recording_url IS NOT NULL
       ORDER BY cr.start_time DESC
       LIMIT $2`,
      [session.organizationId, limit]
    );

    return NextResponse.json({
      success: true,
      recordings: res.rows.map((row) => ({
        ...row,
        maskedPhone: telecomCompliance.maskPhone(row.recipient_phone),
        billableAmountInr: parseFloat(row.billable_amount_inr || '0'),
      })),
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch recordings' },
      { status }
    );
  }
}
