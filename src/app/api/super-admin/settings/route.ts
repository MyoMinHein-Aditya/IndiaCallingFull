import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdminSession(request);
    const settings = await superAdminService.getPlatformSettings();
    return NextResponse.json(settings);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch platform settings' },
      { status }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireSuperAdminSession(request);
    const body = await request.json();
    const updated = await superAdminService.updatePlatformSettings(body, session.userId);
    return NextResponse.json(updated);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to update platform settings' },
      { status }
    );
  }
}
