import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { complianceService } from '@/lib/services/complianceService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_VIEW);
    const requests = await complianceService.listDeletionRequests(session.organizationId);

    return NextResponse.json({
      success: true,
      requests,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('List deletion requests error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to list deletion requests' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.LEAD_UPDATE);
    const body = await request.json();

    const { customerPhone, customerEmail, reason } = body;
    if (!customerPhone || !reason) {
      return NextResponse.json(
        { error: 'customerPhone and reason are required' },
        { status: 400 }
      );
    }

    const item = await complianceService.createDeletionRequest({
      organizationId: session.organizationId,
      customerPhone,
      customerEmail,
      reason,
      actorUserId: session.userId,
    });

    return NextResponse.json({
      success: true,
      message: 'DPDP deletion request registered successfully',
      request: item,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Create deletion request error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to create deletion request' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.ORG_MANAGE_PROFILE);
    const body = await request.json();

    const { requestId, action, rejectionReason } = body;
    if (!requestId || !action) {
      return NextResponse.json(
        { error: 'requestId and action (APPROVE_PURGE | REJECT) are required' },
        { status: 400 }
      );
    }

    const item = await complianceService.processDeletionRequest({
      organizationId: session.organizationId,
      requestId,
      action,
      rejectionReason,
      actorUserId: session.userId,
    });

    return NextResponse.json({
      success: true,
      message:
        action === 'APPROVE_PURGE'
          ? 'Personal data purged successfully under DPDP Right to Erasure'
          : 'Deletion request rejected',
      request: item,
    });
  } catch (err: any) {
    if (err?.name === 'AuthenticationError') return NextResponse.json({ error: err.message }, { status: err.statusCode || 401 });
    if (err.message?.includes('Unauthorized') || err.message?.includes('session')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('Process deletion request error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to process deletion request' },
      { status: 500 }
    );
  }
}
