import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { db } from '@/lib/db/db';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSuperAdminSession(request);
    const { id: organizationId } = await params;

    // Lookup organization and owner email
    const orgRes = await db.query(`
      SELECT o.id, o.name, o.slug, u.email, u.full_name
      FROM public.organizations o
      JOIN public.organization_members om ON om.organization_id = o.id AND om.role = 'ORGANIZATION_OWNER'
      JOIN public.users u ON u.id = om.user_id
      WHERE o.id = $1
      LIMIT 1;
    `, [organizationId]);

    if (orgRes.rowCount === 0) {
      return NextResponse.json(
        { error: 'Organization or organization owner not found' },
        { status: 404 }
      );
    }

    const org = orgRes.rows[0];

    // Invalidate existing pending invitations for this email
    await db.query(`
      UPDATE public.organization_invitations
      SET accepted_at = NOW()
      WHERE organization_id = $1 AND email = $2 AND accepted_at IS NULL;
    `, [organizationId, org.email]);

    // Create a new single-use token valid for 7 days
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await db.query(`
      INSERT INTO public.organization_invitations (
        organization_id, email, full_name, role, token, expires_at, created_by, created_at
      ) VALUES ($1, $2, $3, 'ORGANIZATION_OWNER', $4, $5, $6, NOW());
    `, [organizationId, org.email, org.full_name, token, expiresAt, session.userId]);

    const inviteUrl = `/invite/accept?token=${token}`;

    return NextResponse.json({
      success: true,
      organizationName: org.name,
      adminEmail: org.email,
      inviteUrl,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to generate invitation link' },
      { status }
    );
  }
}
