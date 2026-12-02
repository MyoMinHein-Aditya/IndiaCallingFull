import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { leadService } from '@/lib/services/leadService';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
import { platformPolicy } from '@/lib/auth/platform';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);

    if (!rolePolicy.hasPermission(session.role, PERMISSIONS.CALL_DISPATCH, session.permissions)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient call dispatch permission' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const result = await leadService.dispatchCallToLead({
      leadId: id,
      organizationId: session.organizationId,
      agentId: body.agentId || null,
      actorUserId: session.userId,
      // Client-supplied bypass is ignored unless the caller is a platform super admin (audited).
      bypassCallingHours: await platformPolicy.resolveCallingHoursBypass({
        session,
        requested: body.bypassCallingHours,
        resourceType: 'LEAD',
        resourceId: id,
      }),
    });

    return NextResponse.json(result);
  } catch (error: any) {
    const isNotFound = error.message?.includes('not found');
    const isConsentRevoked = error.message?.includes('revoked consent') || error.message?.includes('Do Not Call');
    const isHoursBlocked = error.message?.includes('TRAI') || error.message?.includes('prohibited');

    return NextResponse.json(
      { error: error.message || 'Failed to dispatch call to lead' },
      { status: isNotFound ? 404 : (isConsentRevoked || isHoursBlocked) ? 403 : 500 }
    );
  }
}
