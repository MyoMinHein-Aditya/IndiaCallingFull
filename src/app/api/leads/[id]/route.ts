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
      `SELECT l.*, c.name as campaign_name
       FROM public.leads l
       LEFT JOIN public.campaigns c ON l.campaign_id = c.id
       WHERE l.id = $1 AND l.organization_id = $2`,
      [id, session.organizationId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const lead = res.rows[0];
    return NextResponse.json({
      success: true,
      lead: {
        ...lead,
        maskedPhone: telecomCompliance.maskPhone(lead.phone_e164),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch lead' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const updates: string[] = [];
    const values: any[] = [];

    if (body.status !== undefined) {
      values.push(body.status);
      updates.push(`status = $${values.length}`);
    }

    if (body.fullName !== undefined) {
      values.push(body.fullName);
      updates.push(`full_name = $${values.length}`);
    }

    if (body.email !== undefined) {
      values.push(body.email);
      updates.push(`email = $${values.length}`);
    }

    if (body.dynamicVariables !== undefined) {
      values.push(JSON.stringify(body.dynamicVariables));
      updates.push(`dynamic_variables = $${values.length}`);
    }

    if (body.metadata !== undefined) {
      values.push(JSON.stringify(body.metadata));
      updates.push(`metadata = $${values.length}`);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    values.push(id, session.organizationId);
    const query = `
      UPDATE public.leads
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = $${values.length - 1} AND organization_id = $${values.length}
      RETURNING *
    `;

    const res = await db.query(query, values);

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      lead: res.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update lead' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id } = await params;

    const res = await db.query(
      `DELETE FROM public.leads WHERE id = $1 AND organization_id = $2 RETURNING id`,
      [id, session.organizationId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Lead deleted successfully' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete lead' },
      { status: 500 }
    );
  }
}
