import { NextRequest, NextResponse } from 'next/server';
import { passwordResetService } from '@/lib/services/passwordResetService';
import { requestValidator } from '@/lib/http/validation';

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')?.trim() || '';
  if (!token || token.length < 16 || token.length > 200) {
    return NextResponse.json({ valid: false }, { status: 200 });
  }
  try {
    const result = await passwordResetService.verifyResetToken(token);
    return NextResponse.json(result, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return requestValidator.internalErrorResponse(err, {
      route: '/api/auth/password-reset/verify',
      method: 'GET',
      category: 'AUTH',
      errorCode: 'PASSWORD_RESET_VERIFY_FAILED',
    });
  }
}
