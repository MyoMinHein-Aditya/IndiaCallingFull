import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const { searchParams } = new URL(request.url);

    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const campaignId = searchParams.get('campaignId');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);

    let query = `
      SELECT l.id, l.organization_id, l.campaign_id, l.full_name, l.phone_e164,
             l.email, l.status, l.dynamic_variables, l.metadata, l.created_at, l.updated_at,
             c.name as campaign_name
      FROM public.leads l
      LEFT JOIN public.campaigns c ON l.campaign_id = c.id
      WHERE l.organization_id = $1
    `;
    const params: any[] = [session.organizationId];

    if (status) {
      params.push(status);
      query += ` AND l.status = $${params.length}`;
    }

    if (campaignId) {
      params.push(campaignId);
      query += ` AND l.campaign_id = $${params.length}`;
    }

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (l.full_name ILIKE $${params.length} OR l.phone_e164 ILIKE $${params.length} OR l.email ILIKE $${params.length})`;
    }

    query += ` ORDER BY l.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const [leadsRes, countRes] = await Promise.all([
      db.query(query, params),
      db.query(
        `SELECT COUNT(*)::int as total FROM public.leads WHERE organization_id = $1`,
        [session.organizationId]
      ),
    ]);

    return NextResponse.json({
      success: true,
      total: countRes.rows[0]?.total || 0,
      leads: leadsRes.rows.map((row) => ({
        ...row,
        maskedPhone: telecomCompliance.maskPhone(row.phone_e164),
      })),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch leads' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const body = await request.json().catch(() => ({}));

    // Support both single lead { fullName, phone, ... } or bulk { leads: [...] }
    const rawLeads = Array.isArray(body.leads) ? body.leads : [body];

    if (rawLeads.length === 0 || !rawLeads[0].fullName || !rawLeads[0].phone) {
      return NextResponse.json(
        { error: 'At least one valid lead with fullName and phone is required' },
        { status: 400 }
      );
    }

    const insertedLeads: any[] = [];
    const errors: any[] = [];

    await db.transaction(async (client) => {
      for (const item of rawLeads) {
        if (!item.fullName || !item.phone) {
          errors.push({ item, error: 'Missing name or phone' });
          continue;
        }

        try {
          const normalizedPhone = telecomCompliance.normalizeIndiaPhone(item.phone);
          const res = await client.query(
            `INSERT INTO public.leads (
               organization_id, campaign_id, full_name, phone_e164,
               email, status, dynamic_variables, metadata
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [
              session.organizationId,
              item.campaignId || null,
              item.fullName.trim(),
              normalizedPhone,
              item.email ? item.email.trim() : null,
              item.status || 'NEW',
              JSON.stringify(item.dynamicVariables || {}),
              JSON.stringify(item.metadata || {}),
            ]
          );
          insertedLeads.push(res.rows[0]);
        } catch (err: any) {
          errors.push({ item, error: err.message });
        }
      }
    });

    return NextResponse.json({
      success: true,
      insertedCount: insertedLeads.length,
      leads: insertedLeads,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to save leads' },
      { status: 500 }
    );
  }
}
