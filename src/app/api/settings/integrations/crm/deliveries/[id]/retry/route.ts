import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { crmWebhookService } from '@/lib/services/crmWebhookService';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request, PERMISSIONS.ORG_MANAGE_PROFILE);
    const { id } = await params;

    const delivery = await crmWebhookService.retryDelivery(id, session.organizationId);

    return NextResponse.json({
      success: true,
      message: 'Delivery retried successfully',
      delivery,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    const isMaxReached = error.message?.includes('Maximum retry') || error.message?.includes('already completed');
    const statusCode = error.name === 'AuthenticationError' ? 401 : isNotFound ? 404 : isMaxReached ? 400 : 500;

    return NextResponse.json(
      { error: error.message || 'Failed to retry webhook delivery' },
      { status: statusCode }
    );
  }
}
