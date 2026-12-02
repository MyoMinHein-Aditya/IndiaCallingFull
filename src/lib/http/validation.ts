import { NextRequest, NextResponse } from 'next/server';
import { z, ZodError, ZodTypeAny } from 'zod';
import { StructuredLogContext, structuredLogger } from '../utils/structuredLogger';

/** An error whose message is safe to show the client, with an HTTP status. */
export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'HttpError';
  }
}

export const passwordSchema = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const emailSchema = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(255, 'Email is too long');

export class RequestValidator {
  /**
   * Build a 400 response from a ZodError with a single human readable `message`
   * (first issue) plus per-field messages for forms.
   */
  validationErrorResponse(error: ZodError): NextResponse {
    const flat = error.flatten();
    const first = error.issues[0];
    // Schema messages are written to be shown to users as-is ("Password must be at least 8 characters").
    const message = first?.message || 'Invalid request';
    return NextResponse.json(
      {
        error: 'Validation failed',
        message,
        fieldErrors: flat.fieldErrors,
        details: flat,
      },
      { status: 400 }
    );
  }

  /**
   * Parse and validate a JSON body. Malformed JSON and schema failures both return 400,
   * never a 500 with a parser stack trace.
   */
  async parseJsonBody<S extends ZodTypeAny>(
    req: NextRequest,
    schema: S
  ): Promise<{ data: z.infer<S>; response?: never } | { data?: never; response: NextResponse }> {
    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return {
        response: NextResponse.json(
          { error: 'Invalid JSON', message: 'Request body must be valid JSON.' },
          { status: 400 }
        ),
      };
    }
    const parsed = schema.safeParse(raw ?? {});
    if (!parsed.success) {
      return { response: this.validationErrorResponse(parsed.error) };
    }
    return { data: parsed.data };
  }

  /**
   * Generic 500 that never leaks SQL, stack traces or driver messages to the client.
   * The real error is logged server-side with a correlation id the user can quote.
   */
  internalErrorResponse(
    err: unknown,
    ctx: Pick<StructuredLogContext, 'route' | 'method'> &
      Partial<Pick<StructuredLogContext, 'category' | 'errorCode' | 'organizationId' | 'userId'>>,
    publicMessage = 'Something went wrong. Please try again.'
  ): NextResponse {
    const correlationId = structuredLogger.logServerError(
      {
        route: ctx.route,
        method: ctx.method,
        category: ctx.category || 'SYSTEM',
        errorCode: ctx.errorCode || 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : String(err),
        organizationId: ctx.organizationId,
        userId: ctx.userId,
      },
      err
    );
    return NextResponse.json(
      { error: 'Internal server error', message: publicMessage, correlationId },
      { status: 500 }
    );
  }
}

export const requestValidator = new RequestValidator();
