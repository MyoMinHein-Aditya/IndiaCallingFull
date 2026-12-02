import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, invalidateAuthCache } from '@/lib/auth/session';
import { organizationService } from '@/lib/services/organizationService';

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;

  return NextResponse.json({
    success: true,
    user: auth.user,
    organization: auth.organization,
    membership: auth.membership,
  });
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireAuth(req);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;

  try {
    const body = await req.json();
    const { fullName, phone } = body;

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return NextResponse.json(
        { error: 'Validation failed', message: 'Full name is required and must be at least 2 characters.' },
        { status: 400 }
      );
    }

    const updatedUser = await organizationService.updateUserProfile({
      userId: auth.user.id,
      organizationId: auth.organization.id,
      fullName: fullName.trim(),
      phone: typeof phone === 'string' ? phone.trim() : undefined,
    });

    invalidateAuthCache(auth.user.id);

    return NextResponse.json({
      success: true,
      message: 'Personal profile updated successfully.',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        fullName: updatedUser.full_name,
        phone: updatedUser.phone,
        createdAt: updatedUser.created_at ? new Date(updatedUser.created_at).toISOString() : auth.user.createdAt,
        isActive: Boolean(updatedUser.is_active),
      },
    });
  } catch (err: any) {
    console.error('Update personal profile error:', err);
    return NextResponse.json(
      { error: 'Failed to update personal profile', message: err.message },
      { status: 500 }
    );
  }
}

export const PUT = PATCH;

