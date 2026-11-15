import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { crmWebhookService } from '@/lib/services/crmWebhookService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const { searchParams } = new URL(request.url);

    const status = searchParams.get('status') || undefined;
    const eventType = searchParams.get('eventType') || undefined;
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 200);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);

    const result = await crmWebhookService.listDeliveries({
      organizationId: session.organizationId,
      status,
      eventType,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      total: result.total,
      deliveries: result.deliveries,
    });
  } catch (error: any) {
    const statusCode = error.name === 'AuthenticationError' ? 401 : 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch webhook deliveries' },
      { status: statusCode }
    );
  }
}
