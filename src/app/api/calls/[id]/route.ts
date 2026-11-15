import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id } = await params;

    const res = await db.query(
      `SELECT cr.*, a.name as agent_name, l.full_name as lead_name,
              l.email as lead_email, c.name as campaign_name
       FROM public.call_records cr
       LEFT JOIN public.agents a ON cr.agent_id = a.id
       LEFT JOIN public.leads l ON cr.lead_id = l.id
       LEFT JOIN public.campaigns c ON cr.campaign_id = c.id
       WHERE cr.id = $1 AND cr.organization_id = $2`,
      [id, session.organizationId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Call record not found' }, { status: 404 });
    }

    const call = res.rows[0];
    return NextResponse.json({
      success: true,
      call: {
        ...call,
        maskedPhone: telecomCompliance.maskPhone(call.recipient_phone),
        billableAmountInr: parseFloat(call.billable_amount_inr || '0'),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch call details' },
      { status: 500 }
    );
  }
}
