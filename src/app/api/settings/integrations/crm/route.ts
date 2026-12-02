import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { crmWebhookService, SUPPORTED_WEBHOOK_EVENTS } from '@/lib/services/crmWebhookService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const config = await crmWebhookService.getConfig(session.organizationId);

    return NextResponse.json({
      success: true,
      config,
      supportedEvents: SUPPORTED_WEBHOOK_EVENTS,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.name === 'AuthenticationError' ? 401 : 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch CRM webhook configuration' },
      { status: statusCode }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.ORG_MANAGE_PROFILE);
    const body = await request.json().catch(() => ({}));
    const { url, name, events, isActive, rateLimitPerMinute, customSecret } = body;

    if (!url) {
      return NextResponse.json({ error: 'url is required' }, { status: 400 });
    }

    const config = await crmWebhookService.saveConfig({
      organizationId: session.organizationId,
      url,
      name,
      events,
      isActive,
      rateLimitPerMinute,
      customSecret,
    });

    return NextResponse.json({
      success: true,
      message: 'CRM webhook configuration saved successfully',
      config,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isSsrf = error.message?.includes('SSRF') || error.message?.includes('prohibited');
    const isBadInput = error.message?.includes('required') || error.message?.includes('Invalid');
    const statusCode = error.name === 'AuthenticationError' ? 401 : isSsrf ? 422 : isBadInput ? 400 : 500;

    return NextResponse.json(
      { error: error.message || 'Failed to save CRM webhook configuration' },
      { status: statusCode }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSession(request, PERMISSIONS.ORG_MANAGE_PROFILE);
    const body = await request.json().catch(() => ({}));
    const { isActive } = body;

    if (isActive === undefined) {
      return NextResponse.json({ error: 'isActive boolean is required' }, { status: 400 });
    }

    const config = await crmWebhookService.toggleActive(session.organizationId, Boolean(isActive));

    return NextResponse.json({
      success: true,
      message: `CRM webhook integration ${isActive ? 'enabled' : 'disabled'}`,
      config,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const isNotFound = error.message?.includes('not found');
    const statusCode = error.name === 'AuthenticationError' ? 401 : isNotFound ? 404 : 500;

    return NextResponse.json(
      { error: error.message || 'Failed to update CRM webhook status' },
      { status: statusCode }
    );
  }
}
