import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdminSession(request);
    const metrics = await superAdminService.getPlatformMonitoring();
    return NextResponse.json(metrics);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch platform monitoring metrics' },
      { status }
    );
  }
}
