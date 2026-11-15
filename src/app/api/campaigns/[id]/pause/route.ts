import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { hasPermission, PERMISSIONS } from '@/lib/auth/rbac';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: campaignId } = await params;

    if (!hasPermission(session.role, PERMISSIONS.CAMPAIGN_UPDATE, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const res = await db.query(
      `UPDATE public.campaigns
       SET status = 'PAUSED', updated_at = NOW()
       WHERE id = $1 AND organization_id = $2
       RETURNING *`,
      [campaignId, session.organizationId]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Campaign paused successfully',
      campaign: res.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to pause campaign' },
      { status: 500 }
    );
  }
}
