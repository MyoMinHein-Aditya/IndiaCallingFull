import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { dashboardService } from '@/lib/services/dashboardService';
import { cacheService } from '@/lib/redis/cache';

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.ANALYTICS_VIEW);
  if (authResult.error) {
    return authResult.error;
  }

  const { auth } = authResult;
  const url = new URL(req.url);
  const dateRange = (url.searchParams.get('range') || '30d') as
    | 'today'
    | '7d'
    | '30d'
    | 'all';
  const refresh = url.searchParams.get('refresh') === 'true';

  try {
    if (refresh) {
      // Invalidate existing dashboard cache for this tenant
      await cacheService.invalidateTenantCache(auth.organization.id, 'dashboard');
    }

    const { metrics, source, latencyMs } = await dashboardService.getDashboardMetrics(
      auth.organization.id,
      dateRange,
      refresh
    );

    const response = NextResponse.json({
      success: true,
      organizationId: auth.organization.id,
      dateRange,
      metrics,
    });

    response.headers.set('X-Cache', source === 'database' ? 'MISS' : 'HIT');
    response.headers.set('X-Cache-Source', source);
    response.headers.set('X-Response-Time', `${latencyMs}ms`);

    return response;
  } catch (error: any) {
    console.error('Dashboard metrics error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch dashboard metrics', message: error.message },
      { status: 500 }
    );
  }
}
