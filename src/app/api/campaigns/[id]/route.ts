import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id } = await params;

    const res = await db.query(
      `SELECT c.*, a.name as agent_name, a.bolna_agent_id
       FROM public.campaigns c
       LEFT JOIN public.agents a ON c.agent_id = a.id
       WHERE c.id = $1 AND c.organization_id = $2`,
      [id, session.organizationId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    const leadsCount = await db.query(
      `SELECT
         COUNT(*)::int as total,
         COUNT(CASE WHEN status = 'NEW' OR status = 'QUEUED' THEN 1 END)::int as pending,
         COUNT(CASE WHEN status = 'CONTACTED' THEN 1 END)::int as contacted,
         COUNT(CASE WHEN status = 'INTERESTED' OR status = 'QUALIFIED' THEN 1 END)::int as qualified
       FROM public.leads
       WHERE campaign_id = $1 AND organization_id = $2`,
      [id, session.organizationId]
    );

    return NextResponse.json({
      success: true,
      campaign: res.rows[0],
      leadStats: leadsCount.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch campaign' },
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

    if (body.name !== undefined) {
      values.push(body.name);
      updates.push(`name = $${values.length}`);
    }

    if (body.status !== undefined) {
      values.push(body.status);
      updates.push(`status = $${values.length}`);
    }

    if (body.concurrencyLimit !== undefined) {
      values.push(body.concurrencyLimit);
      updates.push(`concurrency_limit = $${values.length}`);
    }

    if (body.agentId !== undefined) {
      values.push(body.agentId);
      updates.push(`agent_id = $${values.length}`);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    values.push(id, session.organizationId);
    const query = `
      UPDATE public.campaigns
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = $${values.length - 1} AND organization_id = $${values.length}
      RETURNING *
    `;

    const res = await db.query(query, values);

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, campaign: res.rows[0] });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update campaign' },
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
      `DELETE FROM public.campaigns WHERE id = $1 AND organization_id = $2 RETURNING id`,
      [id, session.organizationId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Campaign deleted successfully' });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete campaign' },
      { status: 500 }
    );
  }
}
