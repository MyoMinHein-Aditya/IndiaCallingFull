/**
 * IndiaCalling.ai — Structured Production Logger
 * Provides sanitized, correlation-indexed server-side error & operational logging.
 * STRICTLY REDACTS: passwords, API keys, JWT secrets, authorization headers, full sensitive phone numbers.
 */

export interface StructuredLogContext {
  correlationId?: string;
  route: string;
  method: string;
  category: 'AUTH' | 'DATABASE' | 'BOLNA_API' | 'VALIDATION' | 'BILLING' | 'TELEPHONY' | 'SYSTEM' | 'AI_MANAGER';
  errorCode: string;
  message: string;
  organizationId?: string;
  userId?: string;
  details?: Record<string, any>;
}

export class StructuredLogger {
  generateCorrelationId(prefix = 'req'): string {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`;
  }

  sanitizeDetails(details?: Record<string, any>): Record<string, any> | undefined {
    if (!details || typeof details !== 'object') return undefined;

    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(details)) {
      const lowerKey = key.toLowerCase();

      if (
        lowerKey.includes('password') ||
        lowerKey.includes('secret') ||
        lowerKey.includes('token') ||
        lowerKey.includes('apikey') ||
        lowerKey.includes('api_key') ||
        lowerKey.includes('auth') ||
        lowerKey.includes('cookie')
      ) {
        sanitized[key] = '[REDACTED]';
      } else if (
        (lowerKey.includes('phone') || lowerKey.includes('mobile')) &&
        typeof value === 'string' &&
        value.length >= 7
      ) {
        // Mask phone numbers according to regulatory compliance (show first 3 and last 2 digits only)
        sanitized[key] = `${value.substring(0, 3)}•••••${value.substring(value.length - 2)}`;
      } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        sanitized[key] = this.sanitizeDetails(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  logServerError(ctx: StructuredLogContext, error?: any): string {
    const correlationId = ctx.correlationId || this.generateCorrelationId();
    const sanitizedDetails = this.sanitizeDetails(ctx.details);
    const errorMessage = error?.message || ctx.message;

    const logPayload = {
      correlationId,
      timestamp: new Date().toISOString(),
      route: ctx.route,
      method: ctx.method,
      category: ctx.category,
      errorCode: ctx.errorCode,
      message: errorMessage,
      organizationId: ctx.organizationId,
      userId: ctx.userId,
      details: sanitizedDetails,
    };

    console.error(`[Server ${ctx.category} Error] [${correlationId}]`, JSON.stringify(logPayload));
    return correlationId;
  }

  logServerInfo(ctx: Omit<StructuredLogContext, 'errorCode'> & { infoCode?: string }): string {
    const correlationId = ctx.correlationId || this.generateCorrelationId();
    const sanitizedDetails = this.sanitizeDetails(ctx.details);

    const logPayload = {
      correlationId,
      timestamp: new Date().toISOString(),
      route: ctx.route,
      method: ctx.method,
      category: ctx.category,
      infoCode: ctx.infoCode || 'INFO',
      message: ctx.message,
      organizationId: ctx.organizationId,
      userId: ctx.userId,
      details: sanitizedDetails,
    };

    console.log(`[Server ${ctx.category} Info] [${correlationId}]`, JSON.stringify(logPayload));
    return correlationId;
  }
}

export const structuredLogger = new StructuredLogger();
