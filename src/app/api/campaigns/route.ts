import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);

    const res = await db.query(
      `SELECT c.*, a.name as agent_name, a.agent_type, a.primary_language,
              COUNT(l.id)::int as total_assigned_leads
       FROM public.campaigns c
       LEFT JOIN public.agents a ON c.agent_id = a.id
       LEFT JOIN public.leads l ON l.campaign_id = c.id
       WHERE c.organization_id = $1
       GROUP BY c.id, a.name, a.agent_type, a.primary_language
       ORDER BY c.created_at DESC`,
      [session.organizationId]
    );

    return NextResponse.json({
      success: true,
      campaigns: res.rows,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch campaigns' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);

    if (!hasPermission(session.role, PERMISSIONS.CAMPAIGN_CREATE, session.permissions)) {
      return NextResponse.json(
        { error: 'Forbidden: Insufficient permissions to create campaigns' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      name,
      agentId,
      scheduleType = 'IMMEDIATE',
      concurrencyLimit = 5,
      retryLimit = 2,
      config = {},
    } = body;

    if (!name || !agentId) {
      return NextResponse.json(
        { error: 'Campaign name and assigned agent are required' },
        { status: 400 }
      );
    }

    // Verify agent belongs to this tenant
    const agentRes = await db.query(
      `SELECT id, name FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [agentId, session.organizationId]
    );

    if (agentRes.rowCount === 0) {
      return NextResponse.json({ error: 'Assigned agent not found' }, { status: 404 });
    }

    const res = await db.query(
      `INSERT INTO public.campaigns (
         organization_id, agent_id, name, status, schedule_type,
         concurrency_limit, retry_limit, config
       ) VALUES ($1, $2, $3, 'DRAFT', $4, $5, $6, $7)
       RETURNING *`,
      [
        session.organizationId,
        agentId,
        name.trim(),
        scheduleType,
        concurrencyLimit,
        retryLimit,
        JSON.stringify(config),
      ]
    );

    return NextResponse.json({
      success: true,
      campaign: res.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to create campaign' },
      { status: 500 }
    );
  }
}
