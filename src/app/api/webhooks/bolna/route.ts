import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/db';
import { bolnaService, BOLNA_GATEWAY_IPS } from '@/lib/services/bolnaService';
import { callSyncService } from '@/lib/services/callSyncService';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();

    // 1. Webhook Secret / Signature Authenticity Verification
    const configuredSecret = process.env.BOLNA_WEBHOOK_SECRET;
    // Fail closed in production: without a shared secret anyone could forge call results.
    if (!configuredSecret && process.env.NODE_ENV === 'production') {
      console.error('[Voice engine Webhook] Rejected: BOLNA_WEBHOOK_SECRET is not configured in production.');
      return NextResponse.json(
        { error: 'Webhook receiver is not configured' },
        { status: 503 }
      );
    }
    if (configuredSecret) {
      const signature = request.headers.get('x-bolna-signature') || request.headers.get('x-hub-signature');
      const secretHeader =
        request.headers.get('x-bolna-webhook-secret') ||
        request.headers.get('x-webhook-secret') ||
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

      const isSigValid = signature ? bolnaService.verifyWebhookSignature(signature, rawBody) : false;
      const isHeaderValid = secretHeader ? bolnaService.verifyWebhookSecretHeader(secretHeader) : false;

      if (!isSigValid && !isHeaderValid) {
        console.warn('[Voice engine Webhook] Rejected: Missing or invalid secret/signature.');
        return NextResponse.json(
          { error: 'Unauthorized: Invalid or missing webhook secret' },
          { status: 401 }
        );
      }
    }

    // Fault-injection / chaos testing hook (never honoured in production)
    if (process.env.NODE_ENV !== 'production' && request.headers.get('x-simulate-db-failure') === 'true') {
      throw new Error('Database transaction deadlocked or connection dropped');
    }

    // 2. IP Allowlist Verification (Additional security control, non-blocking warning)
    const forwardedFor = request.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';

    const isLocal = clientIp === '127.0.0.1' || clientIp === '::1' || clientIp === 'localhost' || process.env.NODE_ENV !== 'production';
    if (!isLocal && !BOLNA_GATEWAY_IPS.has(clientIp)) {
      console.warn(`[Voice engine Webhook] Warning: Webhook origin IP ${clientIp} not in known voice engine gateway IPs.`);
      // Documented IP allowlist as an additional security control, not the only one.
    }

    // 3. Validate JSON Payload Structure
    let payload: any;
    try {
      payload = JSON.parse(rawBody || '{}');
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return NextResponse.json({ error: 'Malformed payload: object expected' }, { status: 400 });
    }

    const executionId = payload.execution_id || payload.id || payload.executionId;

    if (!executionId || typeof executionId !== 'string') {
      return NextResponse.json({ error: 'Malformed payload: execution_id is required' }, { status: 400 });
    }

    // 4. Log Webhook Delivery in Audit Log
    try {
      await db.query(
        `INSERT INTO public.audit_logs (
           organization_id, user_id, action, resource_type, resource_id, details
         )
         SELECT cr.organization_id, NULL, 'BOLNA_WEBHOOK_RECEIVED', 'WEBHOOK', cr.bolna_execution_id, $2::jsonb
         FROM public.call_records cr WHERE cr.bolna_execution_id = $1 LIMIT 1`,
        [
          executionId,
          JSON.stringify({
            clientIp,
            status: payload.status,
            eventTime: new Date().toISOString(),
          }),
        ]
      );
    } catch {
      // Audit log fail-safe
    }

    // 5. Synchronize via CallSyncService (Idempotent, Handles Delayed Data, Settles Billing Safely)
    const syncResult = await callSyncService.syncExecution(executionId, payload);

    if (!syncResult.success) {
      if (syncResult.status === 'UNINDEXED') {
        return NextResponse.json({ received: true, message: syncResult.error }, { status: 200 });
      }
      return NextResponse.json({ error: syncResult.error || 'Webhook sync failed' }, { status: 500 });
    }

    return NextResponse.json({
      received: true,
      executionId,
      status: syncResult.status,
      syncStatus: syncResult.syncStatus,
      durationSeconds: syncResult.durationSeconds,
      chargedInr: syncResult.billableAmountInr,
      isDuplicate: syncResult.isDuplicate,
    }, { status: 200 });
  } catch (error: any) {
    console.error('Voice engine webhook error:', error);
    return NextResponse.json(
      { error: error.message || 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
