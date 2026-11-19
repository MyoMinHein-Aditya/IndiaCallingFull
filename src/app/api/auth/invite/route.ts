import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get('token');

    if (!token) {
      return NextResponse.json({ error: 'Invitation token is required' }, { status: 400 });
    }

    const res = await db.query(`
      SELECT 
        inv.id, inv.organization_id, inv.email, inv.full_name, inv.role,
        inv.expires_at, inv.accepted_at,
        o.name AS organization_name, o.slug AS organization_slug
      FROM public.organization_invitations inv
      JOIN public.organizations o ON o.id = inv.organization_id
      WHERE inv.token = $1
      LIMIT 1;
    `, [token]);

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: 'Invalid or unknown invitation link' },
        { status: 404 }
      );
    }

    const inv = res.rows[0];

    if (inv.accepted_at) {
      return NextResponse.json(
        { error: 'This invitation has already been accepted. Please sign in with your credentials.' },
        { status: 410 }
      );
    }

    if (new Date(inv.expires_at) < new Date()) {
      return NextResponse.json(
        { error: 'This invitation link has expired. Please contact your platform administrator for a new invite.' },
        { status: 410 }
      );
    }

    return NextResponse.json({
      success: true,
      invitation: {
        id: inv.id,
        organizationId: inv.organization_id,
        organizationName: inv.organization_name,
        email: inv.email,
        fullName: inv.full_name,
        role: inv.role,
        expiresAt: inv.expires_at,
      },
    });
  } catch (error: any) {
    console.error('Error validating invitation:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to validate invitation' },
      { status: 500 }
    );
  }
}
