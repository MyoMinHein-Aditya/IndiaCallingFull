import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdminSession, getAuthErrorStatus } from '@/lib/auth/session';
import { superAdminService } from '@/lib/services/superAdminService';

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdminSession(request);
    const data = await superAdminService.getActivityMonitoring();
    return NextResponse.json(data);
  } catch (error: any) {
    const status = getAuthErrorStatus(error) || 500;
    return NextResponse.json(
      { error: error.message || 'Failed to fetch activity monitoring data' },
      { status }
    );
  }
}
