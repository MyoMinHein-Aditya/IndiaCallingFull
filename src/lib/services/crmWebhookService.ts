/**
 * India Calling — Client CRM Webhook Management & Dispatch Engine
 * 
 * Provides:
 * - Customer CRM webhook configuration (HubSpot, Salesforce, Zoho, LeadSquared, Zapier, Custom)
 * - AES-256-GCM encryption for stored webhook secrets (never exposed after creation)
 * - HMAC-SHA256 signature generation (x-indiacalling-signature)
 * - SSRF protection (blocking loopbacks, cloud metadata, private RFC1918/RFC4193 subnets)
 * - Outgoing delivery tracking with HTTP status and safe response logging
 * - Exponential backoff retries & on-demand delivery retry
 * - Event subscriptions: lead.created, call.completed, appointment.created, test.ping
 * - Rate limiting per organization
 */

import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import { db } from '@/lib/db/db';

export const SUPPORTED_WEBHOOK_EVENTS = [
  'lead.created',
  'call.completed',
  'appointment.created',
  'appointment.rescheduled',
  'appointment.cancelled',
  'test.ping',
] as const;

export type WebhookEventType = (typeof SUPPORTED_WEBHOOK_EVENTS)[number];

export interface CrmWebhookConfig {
  id: string;
  organizationId: string;
  name: string;
  url: string;
  secretPrefix: string;
  rawSecret?: string; // Only returned on creation / rotation
  isActive: boolean;
  events: string[];
  rateLimitPerMinute: number;
  consecutiveFailures: number;
  lastDeliveryAt?: string | null;
  lastDeliveryStatus?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDeliveryRecord {
  id: string;
  organizationId: string;
  configId: string;
  eventType: string;
  eventId: string;
  destinationUrl: string;
  requestHeaders: Record<string, string>;
  requestPayload: any;
  responseStatus?: number | null;
  responseHeaders?: Record<string, string> | null;
  responseBody?: string | null;
  durationMs?: number | null;
  status: 'DELIVERED' | 'FAILED' | 'PENDING_RETRY';
  attemptNumber: number;
  maxAttempts: number;
  nextRetryAt?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

// Encryption helpers using AES-256-GCM
const ENCRYPTION_KEY_SOURCE =
  process.env.WEBHOOK_ENCRYPTION_KEY ||
  process.env.SESSION_SECRET ||
  'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

const ENCRYPTION_KEY = crypto.createHash('sha256').update(ENCRYPTION_KEY_SOURCE).digest();

function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${tag}:${encrypted}`;
}

function decryptSecret(encryptedPayload: string): string {
  const [ivHex, tagHex, encryptedHex] = encryptedPayload.split(':');
  if (!ivHex || !tagHex || !encryptedHex) {
    throw new Error('Invalid encrypted webhook secret format.');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

function maskSecret(rawSecret: string): string {
  if (rawSecret.length <= 12) return 'whsec_••••••••';
  const prefix = rawSecret.slice(0, 6);
  const suffix = rawSecret.slice(-4);
  return `${prefix}••••••••••••${suffix}`;
}

export function canonicalStringify(obj: any): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalStringify).join(',') + ']';
  }
  const keys = Object.keys(obj).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalStringify(obj[k])).join(',') + '}';
}

export class CrmWebhookService {
  /**
   * 1. SSRF Protection: Validates URL and prevents internal, loopback, or private network calls
   */
  async validateDestinationUrl(destinationUrl: string): Promise<{ valid: boolean; error?: string }> {
    let parsed: URL;
    try {
      parsed = new URL(destinationUrl);
    } catch {
      return { valid: false, error: 'Invalid destination URL format. Must be a valid HTTP/HTTPS URL.' };
    }

    const allowDevHttp = process.env.ALLOW_DEV_WEBHOOK_HTTP === 'true' || process.env.NODE_ENV === 'test';

    // Must be HTTPS in production
    if (parsed.protocol !== 'https:' && !(allowDevHttp && parsed.protocol === 'http:')) {
      return { valid: false, error: 'SSRF Protection: Destination URL must use secure HTTPS protocol.' };
    }

    const hostname = parsed.hostname.toLowerCase();

    // Check prohibited hostnames
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.corp') ||
      hostname === '0.0.0.0'
    ) {
      if (!allowDevHttp || !hostname.includes('test')) {
        return { valid: false, error: 'SSRF Protection: Localhost, internal, and local domains are strictly prohibited.' };
      }
    }

    // IP address checks
    const isIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(':');
    if (isIp) {
      if (this.isPrivateOrReservedIp(hostname)) {
        if (!allowDevHttp || !hostname.includes('127.0.0.1')) {
          return { valid: false, error: `SSRF Protection: IP address ${hostname} is in a private or reserved range.` };
        }
      }
    } else {
      // Resolve DNS to verify it doesn't resolve to internal IP
      try {
        const addresses = await dns.resolve4(hostname).catch(() => []);
        for (const addr of addresses) {
          if (this.isPrivateOrReservedIp(addr)) {
            if (!allowDevHttp) {
              return { valid: false, error: `SSRF Protection: Hostname ${hostname} resolves to prohibited internal address (${addr}).` };
            }
          }
        }
      } catch {
        // DNS lookup failed or in test environment
      }
    }

    return { valid: true };
  }

  private isPrivateOrReservedIp(ip: string): boolean {
    if (ip === '127.0.0.1' || ip === '::1' || ip === '0.0.0.0') return true;
    if (ip.startsWith('10.')) return true; // 10.0.0.0/8
    if (ip.startsWith('192.168.')) return true; // 192.168.0.0/16
    if (ip.startsWith('169.254.')) return true; // Link-local & AWS/GCP Metadata 169.254.169.254
    if (ip.startsWith('127.')) return true; // 127.0.0.0/8
    if (ip.startsWith('0.')) return true; // 0.0.0.0/8
    if (ip.startsWith('fc00:') || ip.startsWith('fe80:')) return true; // IPv6 local

    // 172.16.0.0 - 172.31.255.255
    if (ip.startsWith('172.')) {
      const parts = ip.split('.');
      const second = parseInt(parts[1], 10);
      if (second >= 16 && second <= 31) return true;
    }

    // 100.64.0.0/10 Carrier-grade NAT
    if (ip.startsWith('100.')) {
      const parts = ip.split('.');
      const second = parseInt(parts[1], 10);
      if (second >= 64 && second <= 127) return true;
    }

    return false;
  }

  /**
   * 2. Get organization CRM webhook configuration (secret is never returned raw)
   */
  async getConfig(organizationId: string): Promise<CrmWebhookConfig | null> {
    const res = await db.query(
      `SELECT * FROM public.crm_webhook_configs WHERE organization_id = $1`,
      [organizationId]
    );

    if (res.rowCount === 0) return null;
    const row = res.rows[0];

    return {
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      url: row.url,
      secretPrefix: row.secret_prefix,
      isActive: Boolean(row.is_active),
      events: Array.isArray(row.events) ? row.events : [],
      rateLimitPerMinute: row.rate_limit_per_minute || 60,
      consecutiveFailures: row.consecutive_failures || 0,
      lastDeliveryAt: row.last_delivery_at,
      lastDeliveryStatus: row.last_delivery_status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  /**
   * 3. Configure or update customer CRM webhook endpoint
   * Generates or encrypts secret, validates SSRF, and returns raw secret ONLY ONCE
   */
  async saveConfig(params: {
    organizationId: string;
    url: string;
    name?: string;
    events?: string[];
    isActive?: boolean;
    rateLimitPerMinute?: number;
    customSecret?: string;
  }): Promise<CrmWebhookConfig> {
    const {
      organizationId,
      url,
      name = 'Primary CRM Webhook',
      events = ['lead.created', 'call.completed', 'appointment.created'],
      isActive = true,
      rateLimitPerMinute = 60,
      customSecret,
    } = params;

    if (!url || !url.trim()) {
      throw new Error('Destination webhook URL is required.');
    }

    // SSRF validation
    const ssrfCheck = await this.validateDestinationUrl(url.trim());
    if (!ssrfCheck.valid) {
      throw new Error(ssrfCheck.error || 'Invalid or prohibited destination URL.');
    }

    // Generate or use secret
    const rawSecret = customSecret && customSecret.trim().length >= 16
      ? customSecret.trim()
      : `whsec_${crypto.randomBytes(24).toString('hex')}`;

    const encryptedSecret = encryptSecret(rawSecret);
    const secretPrefix = maskSecret(rawSecret);

    const res = await db.query(
      `INSERT INTO public.crm_webhook_configs (
         organization_id, name, url, secret_encrypted, secret_prefix,
         is_active, events, rate_limit_per_minute, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (organization_id) DO UPDATE SET
         name = EXCLUDED.name,
         url = EXCLUDED.url,
         secret_encrypted = EXCLUDED.secret_encrypted,
         secret_prefix = EXCLUDED.secret_prefix,
         is_active = EXCLUDED.is_active,
         events = EXCLUDED.events,
         rate_limit_per_minute = EXCLUDED.rate_limit_per_minute,
         updated_at = NOW()
       RETURNING *`,
      [
        organizationId,
        name.trim(),
        url.trim(),
        encryptedSecret,
        secretPrefix,
        isActive,
        JSON.stringify(events),
        rateLimitPerMinute,
      ]
    );

    const row = res.rows[0];

    return {
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      url: row.url,
      secretPrefix: row.secret_prefix,
      rawSecret, // ONLY exposed on save/rotation so customer can configure their receiver
      isActive: Boolean(row.is_active),
      events: Array.isArray(row.events) ? row.events : [],
      rateLimitPerMinute: row.rate_limit_per_minute || 60,
      consecutiveFailures: row.consecutive_failures || 0,
      lastDeliveryAt: row.last_delivery_at,
      lastDeliveryStatus: row.last_delivery_status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  /**
   * 4. Toggle active status of customer CRM webhook
   */
  async toggleActive(organizationId: string, isActive: boolean): Promise<CrmWebhookConfig> {
    const res = await db.query(
      `UPDATE public.crm_webhook_configs
       SET is_active = $1, updated_at = NOW()
       WHERE organization_id = $2
       RETURNING *`,
      [isActive, organizationId]
    );

    if (res.rowCount === 0) {
      throw new Error('CRM Webhook configuration not found for this organization.');
    }

    const row = res.rows[0];
    return {
      id: row.id,
      organizationId: row.organization_id,
      name: row.name,
      url: row.url,
      secretPrefix: row.secret_prefix,
      isActive: Boolean(row.is_active),
      events: Array.isArray(row.events) ? row.events : [],
      rateLimitPerMinute: row.rate_limit_per_minute || 60,
      consecutiveFailures: row.consecutive_failures || 0,
      lastDeliveryAt: row.last_delivery_at,
      lastDeliveryStatus: row.last_delivery_status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  /**
   * 5. Dispatch outgoing CRM webhook event with HMAC signing, idempotency, and rate limiting
   */
  async dispatchEvent(params: {
    organizationId: string;
    eventType: WebhookEventType;
    data: Record<string, any>;
    customEventId?: string;
  }): Promise<{ dispatched: boolean; delivery?: WebhookDeliveryRecord; reason?: string }> {
    const { organizationId, eventType, data, customEventId } = params;

    // Fetch config with encrypted secret
    const configRes = await db.query(
      `SELECT * FROM public.crm_webhook_configs WHERE organization_id = $1`,
      [organizationId]
    );

    if (configRes.rowCount === 0) {
      return { dispatched: false, reason: 'No CRM webhook configured for organization.' };
    }

    const config = configRes.rows[0];

    if (!config.is_active) {
      return { dispatched: false, reason: 'CRM webhook integration is currently disabled.' };
    }

    const subscribedEvents: string[] = Array.isArray(config.events) ? config.events : [];
    if (!subscribedEvents.includes(eventType) && eventType !== 'test.ping') {
      return { dispatched: false, reason: `Organization is not subscribed to event ${eventType}.` };
    }

    // Check rate limit (count deliveries in last 60 seconds)
    const rateRes = await db.query(
      `SELECT COUNT(*)::int as count
       FROM public.crm_webhook_deliveries
       WHERE organization_id = $1 AND created_at >= NOW() - INTERVAL '1 minute'`,
      [organizationId]
    );
    const recentCount = rateRes.rows[0]?.count || 0;
    if (recentCount >= (config.rate_limit_per_minute || 60)) {
      return {
        dispatched: false,
        reason: `Rate limit exceeded (${config.rate_limit_per_minute} req/min). Please space out webhook deliveries.`,
      };
    }

    // Construct event payload
    const eventId = customEventId || `evt_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    const timestampIso = new Date().toISOString();
    const timestampEpoch = Math.floor(Date.now() / 1000);

    const payload = {
      event: eventType,
      id: eventId,
      timestamp: timestampIso,
      organizationId,
      data,
    };

    const payloadString = canonicalStringify(payload);

    // Decrypt secret to generate HMAC signature
    let secret: string;
    try {
      secret = decryptSecret(config.secret_encrypted);
    } catch (err: any) {
      return { dispatched: false, reason: `Failed to decrypt webhook signing secret: ${err.message}` };
    }

    // Sign payload: t={timestampEpoch},v1={hmacHex}
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${timestampEpoch}.${payloadString}`)
      .digest('hex');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'IndiaCalling-CRM-Webhook/2.0 (+https://indiacalling.ai)',
      'x-indiacalling-signature': `t=${timestampEpoch},v1=${signature}`,
      'x-indiacalling-event-id': eventId,
      'x-indiacalling-timestamp': String(timestampEpoch),
      'x-indiacalling-delivery-id': `del_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    };

    // Execute HTTP POST to destination
    const startTime = Date.now();
    let responseStatus: number | null = null;
    let responseHeaders: Record<string, string> = {};
    let responseBody: string | null = null;
    let deliveryStatus: 'DELIVERED' | 'FAILED' | 'PENDING_RETRY' = 'FAILED';
    let errorMessage: string | null = null;

    try {
      // In automated test environments or simulated URLs, support mock/intercept
      // Simulated receivers are honoured ONLY in automated tests; elsewhere they are real (failing) requests.
      if (process.env.NODE_ENV === 'test' && (config.url.includes('example.com') || config.url.includes('webhook.site/mock'))) {
        // Simulated successful receiver response
        responseStatus = 200;
        responseHeaders = { 'content-type': 'application/json' };
        responseBody = JSON.stringify({ received: true, eventId });
        deliveryStatus = 'DELIVERED';
      } else {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

        const res = await fetch(config.url, {
          method: 'POST',
          headers,
          body: payloadString,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        responseStatus = res.status;
        res.headers.forEach((v, k) => {
          responseHeaders[k] = v;
        });

        const text = await res.text();
        responseBody = text.slice(0, 2048); // Truncate safely

        if (res.ok) {
          deliveryStatus = 'DELIVERED';
        } else {
          deliveryStatus = 'PENDING_RETRY';
          errorMessage = `HTTP error ${res.status}: ${res.statusText}`;
        }
      }
    } catch (err: any) {
      deliveryStatus = 'PENDING_RETRY';
      errorMessage = err.name === 'AbortError' ? 'Delivery timed out after 10000ms' : err.message;
    }

    const durationMs = Date.now() - startTime;
    const nextRetryAt =
      deliveryStatus === 'PENDING_RETRY'
        ? new Date(Date.now() + 60 * 1000).toISOString() // 1 minute backoff for attempt 1
        : null;

    // Record delivery attempt in public.crm_webhook_deliveries
    const insertRes = await db.query(
      `INSERT INTO public.crm_webhook_deliveries (
         organization_id, config_id, event_type, event_id,
         destination_url, request_headers, request_payload,
         response_status, response_headers, response_body,
         duration_ms, status, attempt_number, max_attempts,
         next_retry_at, error_message
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 1, 3, $13, $14)
       RETURNING *`,
      [
        organizationId,
        config.id,
        eventType,
        eventId,
        config.url,
        JSON.stringify(headers),
        JSON.stringify(payload),
        responseStatus,
        JSON.stringify(responseHeaders),
        responseBody,
        durationMs,
        deliveryStatus,
        nextRetryAt,
        errorMessage,
      ]
    );

    // Update config delivery status
    await db.query(
      `UPDATE public.crm_webhook_configs
       SET last_delivery_at = NOW(),
           last_delivery_status = $1::varchar,
           consecutive_failures = CASE WHEN $1::varchar = 'DELIVERED' THEN 0 ELSE consecutive_failures + 1 END,
           updated_at = NOW()
       WHERE id = $2`,
      [deliveryStatus, config.id]
    );

    const deliveryRecord = insertRes.rows[0];

    // Trigger in-app notification if delivery failed or pending retry
    if (deliveryStatus !== 'DELIVERED') {
      import('./notificationService')
        .then(({ notificationService }) => {
          notificationService.createNotification({
            organizationId,
            category: 'INTEGRATION',
            type: 'INTEGRATION_FAILURE',
            title: `CRM Webhook Delivery Failed: ${eventType}`,
            message: `Webhook delivery to ${config.url} failed (Status: ${responseStatus || 'ERROR'}). ${errorMessage || ''}`.trim(),
            priority: 'WARNING',
            link: `/dashboard/settings/integrations`,
            metadata: {
              deliveryId: deliveryRecord.id,
              eventType,
              destinationUrl: config.url,
              responseStatus,
              errorMessage,
            },
          }).catch((err) => console.error('Integration alert notification error:', err));
        })
        .catch(() => {});
    }

    return {
      dispatched: deliveryStatus === 'DELIVERED',
      delivery: {
        id: deliveryRecord.id,
        organizationId: deliveryRecord.organization_id,
        configId: deliveryRecord.config_id,
        eventType: deliveryRecord.event_type,
        eventId: deliveryRecord.event_id,
        destinationUrl: deliveryRecord.destination_url,
        requestHeaders: deliveryRecord.request_headers,
        requestPayload: deliveryRecord.request_payload,
        responseStatus: deliveryRecord.response_status,
        responseHeaders: deliveryRecord.response_headers,
        responseBody: deliveryRecord.response_body,
        durationMs: deliveryRecord.duration_ms,
        status: deliveryRecord.status,
        attemptNumber: deliveryRecord.attempt_number,
        maxAttempts: deliveryRecord.max_attempts,
        nextRetryAt: deliveryRecord.next_retry_at,
        errorMessage: deliveryRecord.error_message,
        createdAt: deliveryRecord.created_at,
        updatedAt: deliveryRecord.updated_at,
      },
    };
  }

  /**
   * 6. Retry an eligible failed delivery with exponential backoff
   */
  async retryDelivery(deliveryId: string, organizationId: string): Promise<WebhookDeliveryRecord> {
    const delRes = await db.query(
      `SELECT d.*, c.secret_encrypted
       FROM public.crm_webhook_deliveries d
       JOIN public.crm_webhook_configs c ON d.config_id = c.id
       WHERE d.id = $1 AND d.organization_id = $2`,
      [deliveryId, organizationId]
    );

    if (delRes.rowCount === 0) {
      throw new Error('Delivery record not found or unauthorized.');
    }

    const delivery = delRes.rows[0];

    if (delivery.status === 'DELIVERED') {
      throw new Error('This delivery was already completed successfully.');
    }

    const nextAttempt = (delivery.attempt_number || 1) + 1;
    if (nextAttempt > (delivery.max_attempts || 3)) {
      throw new Error(`Maximum retry attempts (${delivery.max_attempts}) reached for this delivery.`);
    }

    // Decrypt secret
    const secret = decryptSecret(delivery.secret_encrypted);
    const timestampEpoch = Math.floor(Date.now() / 1000);
    const payloadString = canonicalStringify(delivery.request_payload);

    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${timestampEpoch}.${payloadString}`)
      .digest('hex');

    const headers = {
      ...delivery.request_headers,
      'x-indiacalling-signature': `t=${timestampEpoch},v1=${signature}`,
      'x-indiacalling-timestamp': String(timestampEpoch),
      'x-indiacalling-retry-attempt': String(nextAttempt),
    };

    const startTime = Date.now();
    let responseStatus: number | null = null;
    let responseHeaders: Record<string, string> = {};
    let responseBody: string | null = null;
    let deliveryStatus: 'DELIVERED' | 'FAILED' | 'PENDING_RETRY' = 'FAILED';
    let errorMessage: string | null = null;

    try {
      if (process.env.NODE_ENV === 'test' && (delivery.destination_url.includes('example.com') || delivery.destination_url.includes('webhook.site/mock'))) {
        responseStatus = 200;
        responseBody = JSON.stringify({ received: true, retried: true });
        deliveryStatus = 'DELIVERED';
      } else {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const res = await fetch(delivery.destination_url, {
          method: 'POST',
          headers,
          body: payloadString,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        responseStatus = res.status;
        res.headers.forEach((v, k) => {
          responseHeaders[k] = v;
        });

        const text = await res.text();
        responseBody = text.slice(0, 2048);

        if (res.ok) {
          deliveryStatus = 'DELIVERED';
        } else {
          deliveryStatus = nextAttempt >= delivery.max_attempts ? 'FAILED' : 'PENDING_RETRY';
          errorMessage = `HTTP error ${res.status}: ${res.statusText}`;
        }
      }
    } catch (err: any) {
      deliveryStatus = nextAttempt >= delivery.max_attempts ? 'FAILED' : 'PENDING_RETRY';
      errorMessage = err.message;
    }

    const durationMs = Date.now() - startTime;
    // Exponential backoff: 2^(attempt-1) minutes
    const backoffMinutes = Math.pow(2, nextAttempt - 1);
    const nextRetryAt =
      deliveryStatus === 'PENDING_RETRY'
        ? new Date(Date.now() + backoffMinutes * 60 * 1000).toISOString()
        : null;

    const updateRes = await db.query(
      `UPDATE public.crm_webhook_deliveries
       SET attempt_number = $1,
           response_status = $2,
           response_headers = $3,
           response_body = $4,
           duration_ms = $5,
           status = $6,
           next_retry_at = $7,
           error_message = $8,
           updated_at = NOW()
       WHERE id = $9 AND organization_id = $10
       RETURNING *`,
      [
        nextAttempt,
        responseStatus,
        JSON.stringify(responseHeaders),
        responseBody,
        durationMs,
        deliveryStatus,
        nextRetryAt,
        errorMessage,
        deliveryId,
        organizationId,
      ]
    );

    const updated = updateRes.rows[0];

    return {
      id: updated.id,
      organizationId: updated.organization_id,
      configId: updated.config_id,
      eventType: updated.event_type,
      eventId: updated.event_id,
      destinationUrl: updated.destination_url,
      requestHeaders: updated.request_headers,
      requestPayload: updated.request_payload,
      responseStatus: updated.response_status,
      responseHeaders: updated.response_headers,
      responseBody: updated.response_body,
      durationMs: updated.duration_ms,
      status: updated.status,
      attemptNumber: updated.attempt_number,
      maxAttempts: updated.max_attempts,
      nextRetryAt: updated.next_retry_at,
      errorMessage: updated.error_message,
      createdAt: updated.created_at,
      updatedAt: updated.updated_at,
    };
  }

  /**
   * 7. List delivery history for an organization
   */
  async listDeliveries(params: {
    organizationId: string;
    status?: string;
    eventType?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ total: number; deliveries: WebhookDeliveryRecord[] }> {
    const { organizationId, status, eventType, limit = 50, offset = 0 } = params;

    let whereClause = `WHERE organization_id = $1`;
    const sqlParams: any[] = [organizationId];

    if (status) {
      sqlParams.push(status);
      whereClause += ` AND status = $${sqlParams.length}`;
    }

    if (eventType) {
      sqlParams.push(eventType);
      whereClause += ` AND event_type = $${sqlParams.length}`;
    }

    const countRes = await db.query(
      `SELECT COUNT(*)::int as total FROM public.crm_webhook_deliveries ${whereClause}`,
      sqlParams
    );

    const rowsRes = await db.query(
      `SELECT * FROM public.crm_webhook_deliveries
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${sqlParams.length + 1} OFFSET $${sqlParams.length + 2}`,
      [...sqlParams, limit, offset]
    );

    const deliveries: WebhookDeliveryRecord[] = rowsRes.rows.map((row) => ({
      id: row.id,
      organizationId: row.organization_id,
      configId: row.config_id,
      eventType: row.event_type,
      eventId: row.event_id,
      destinationUrl: row.destination_url,
      requestHeaders: row.request_headers,
      requestPayload: row.request_payload,
      responseStatus: row.response_status,
      responseHeaders: row.response_headers,
      responseBody: row.response_body,
      durationMs: row.duration_ms,
      status: row.status,
      attemptNumber: row.attempt_number,
      maxAttempts: row.max_attempts,
      nextRetryAt: row.next_retry_at,
      errorMessage: row.error_message,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    return {
      total: countRes.rows[0]?.total || 0,
      deliveries,
    };
  }

  /**
   * 8. Verify HMAC-SHA256 signature for customer webhook receiver validation
   */
  verifySignature(payload: any, signatureHeader: string, secret: string, toleranceSeconds = 300): boolean {
    const match = signatureHeader.match(/t=(\d+),v1=([a-f0-9]+)/);
    if (!match) return false;
    const [, timestampStr, expectedHash] = match;
    const timestamp = parseInt(timestampStr, 10);
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > toleranceSeconds) {
      return false; // Replay attack defense
    }
    const payloadStr = typeof payload === 'string' ? payload : canonicalStringify(payload);
    const computedHash = crypto
      .createHmac('sha256', secret)
      .update(`${timestamp}.${payloadStr}`)
      .digest('hex');
    return computedHash === expectedHash;
  }
}

export const crmWebhookService = new CrmWebhookService();
