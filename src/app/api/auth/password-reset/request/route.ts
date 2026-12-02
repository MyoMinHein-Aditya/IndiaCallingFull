import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { parseJsonBody, emailSchema } from '@/lib/http/validation';
import { allowResetRequest, notifyAdminsOfResetRequest } from '@/lib/services/passwordResetService';

const requestSchema = z.object({ email: emailSchema });

// Identical for every outcome so the endpoint cannot be used to discover accounts.
const GENERIC_RESPONSE = {
  success: true,
  message:
    'If an account exists for that email, your organization admin has been notified. They can send you a secure reset link.',
};

export async function POST(request: NextRequest) {
  const parsed = await parseJsonBody(request, requestSchema);
  if (parsed.response) return parsed.response;

  const email = parsed.data.email;
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';

  if (allowResetRequest(email, ip)) {
    // Fire-and-forget so response timing does not depend on whether the account exists.
    void notifyAdminsOfResetRequest(email);
  }

  return NextResponse.json(GENERIC_RESPONSE, { status: 200 });
}
