import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { crmWebhookService } from '@/lib/services/crmWebhookService';

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.ORG_MANAGE_PROFILE);

    const result = await crmWebhookService.dispatchEvent({
      organizationId: session.organizationId,
      eventType: 'test.ping',
      data: {
        message: 'Hello from India Calling CRM Webhook Integration!',
        triggeredByUserId: session.userId,
        testTimestamp: new Date().toISOString(),
        integrationStatus: 'ACTIVE',
      },
    });

    if (!result.dispatched && !result.delivery) {
      return NextResponse.json(
        { success: false, error: result.reason || 'Failed to dispatch test webhook' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      dispatched: result.dispatched,
      message: result.dispatched
        ? 'Test webhook dispatched and delivered successfully!'
        : 'Test webhook dispatched but receiver returned an error or is pending retry.',
      delivery: result.delivery,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.name === 'AuthenticationError' ? 401 : 500;
    return NextResponse.json(
      { error: error.message || 'Internal error dispatching test webhook' },
      { status: statusCode }
    );
  }
}
