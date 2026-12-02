import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { auditService } from '@/lib/services/auditService';

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.AUDIT_VIEW);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;
  const url = new URL(req.url);
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10), 100);
  const offset = parseInt(url.searchParams.get('offset') || '0', 10);

  try {
    const logs = await auditService.getAuditLogs(auth.organization.id, limit, offset);
    return NextResponse.json({ success: true, logs });
  } catch (error: any) {
    console.error('Audit logs fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch audit logs', message: error.message },
      { status: 500 }
    );
  }
}
