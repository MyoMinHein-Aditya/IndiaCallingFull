import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { passwordSchema, requestValidator } from '@/lib/http/validation';
import { passwordResetService } from '@/lib/services/passwordResetService';

const completeSchema = z.object({
  token: z
    .string({ required_error: 'Reset token is required' })
    .trim()
    .min(16, 'This reset link is invalid.')
    .max(200, 'This reset link is invalid.'),
  password: passwordSchema,
});

export async function POST(request: NextRequest) {
  const parsed = await requestValidator.parseJsonBody(request, completeSchema);
  if (parsed.response) return parsed.response;

  try {
    await passwordResetService.completePasswordReset(parsed.data.token, parsed.data.password);
    return NextResponse.json({
      success: true,
      message: 'Your password has been reset. You can now sign in with your new password.',
    });
  } catch (err: any) {
    if (err?.name === 'HttpError') {
      return NextResponse.json({ error: err.message, message: err.message }, { status: err.statusCode });
    }
    return requestValidator.internalErrorResponse(err, {
      route: '/api/auth/password-reset/complete',
      method: 'POST',
      category: 'AUTH',
      errorCode: 'PASSWORD_RESET_COMPLETE_FAILED',
    });
  }
}
