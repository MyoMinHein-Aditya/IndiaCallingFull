import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { organizationService } from '@/lib/services/organizationService';

export async function POST(req: NextRequest) {
  const authResult = await requireAuth(req);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;

  try {
    const body = await req.json();
    const { currentPassword, newPassword, confirmPassword } = body;

    if (!currentPassword) {
      return NextResponse.json(
        { error: 'Validation failed', message: 'Current password is required.' },
        { status: 400 }
      );
    }

    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      return NextResponse.json(
        { error: 'Validation failed', message: 'New password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'Validation failed', message: 'New password and confirmation do not match.' },
        { status: 400 }
      );
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: 'Validation failed', message: 'New password cannot be the same as your current password.' },
        { status: 400 }
      );
    }

    await organizationService.changeUserPassword({
      userId: auth.user.id,
      organizationId: auth.organization.id,
      currentPassword,
      newPassword,
    });

    return NextResponse.json({
      success: true,
      message: 'Password changed successfully. Your account is secured.',
    });
  } catch (err: any) {
    console.error('Password change error:', err);
    return NextResponse.json(
      { error: 'Password change failed', message: err.message },
      { status: err.message.includes('incorrect') ? 400 : 500 }
    );
  }
}
