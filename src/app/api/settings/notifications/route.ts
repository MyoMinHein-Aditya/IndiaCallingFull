import { NextRequest, NextResponse } from 'next/server';
import { requireSession, getAuthErrorStatus } from '@/lib/auth/session';
import { notificationService } from '@/lib/services/notificationService';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const preferences = await notificationService.getPreferences(
      session.userId,
      session.organizationId
    );

    const emailProviderConfigured = !!(
      process.env.RESEND_API_KEY ||
      process.env.SENDGRID_API_KEY ||
      process.env.SMTP_HOST
    );

    return NextResponse.json({
      success: true,
      preferences,
      providerStatus: {
        emailProviderConfigured,
        activeProvider: process.env.RESEND_API_KEY
          ? 'Resend'
          : process.env.SENDGRID_API_KEY
          ? 'SendGrid'
          : process.env.SMTP_HOST
          ? 'SMTP'
          : 'None',
      },
    });
  } catch (err: any) {
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Get notification preferences error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to fetch notification preferences' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const body = await request.json();

    const allowedKeys = [
      'inAppCampaigns',
      'inAppCalls',
      'inAppAppointments',
      'inAppBilling',
      'inAppIntegrations',
      'emailCampaigns',
      'emailCalls',
      'emailAppointments',
      'emailBilling',
      'emailIntegrations',
    ];

    const updates: Record<string, boolean> = {};
    for (const key of allowedKeys) {
      if (typeof body[key] === 'boolean') {
        updates[key] = body[key];
      }
    }

    const updated = await notificationService.updatePreferences(
      session.userId,
      session.organizationId,
      updates
    );

    return NextResponse.json({
      success: true,
      message: 'Notification preferences updated successfully',
      preferences: updated,
    });
  } catch (err: any) {
    const authStatus = getAuthErrorStatus(err);
    if (authStatus) {
      return NextResponse.json({ error: err.message || 'Unauthorized' }, { status: authStatus });
    }
    console.error('Update notification preferences error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to update notification preferences' },
      { status: 500 }
    );
  }
}
